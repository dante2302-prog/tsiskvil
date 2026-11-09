import { withSafeErrors } from '../_shared/safeErrors.ts';
// Unified outbound notification dispatcher for messaging channels.
// Channels are configured in the app (Integrations page) and stored in integration_settings.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { getCaller, requireRole, authErrorResponse } from '../_shared/authz.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rate-limiter.ts';
import { escapeTelegram, CHANNEL_RATE } from './security.ts';

type ChannelId = "telegram" | "slack" | "teams" | "whatsapp";

const CHANNELS: ChannelId[] = ["telegram", "slack", "teams", "whatsapp"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sendTelegram(settings: Record<string, string>, text: string) {
  const token = settings.bot_token;
  const chatId = settings.chat_id;
  if (!token || !chatId) throw new Error("Telegram: bot_token / chat_id missing");
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: escapeTelegram(text), parse_mode: "HTML" }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Telegram [${res.status}]: ${body}`);
  const parsed = JSON.parse(body);
  if (!parsed.ok) throw new Error(`Telegram: ${parsed.description ?? body}`);
}

async function sendWebhookText(
  label: string,
  url: string | undefined,
  payload: unknown,
) {
  if (!url) throw new Error(`${label}: webhook_url missing`);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`${label} [${res.status}]: ${body}`);
}

async function dispatch(
  channel: ChannelId,
  settings: Record<string, string>,
  text: string,
) {
  switch (channel) {
    case "telegram":
      return sendTelegram(settings, text);
    case "slack":
      return sendWebhookText("Slack", settings.webhook_url, { text });
    case "teams":
      return sendWebhookText("Teams", settings.webhook_url, {
        "@type": "MessageCard",
        "@context": "https://schema.org/extensions",
        text,
      });
    case "whatsapp": {
      const token = settings.access_token;
      const phoneId = settings.phone_number_id;
      const to = settings.default_recipient;
      if (!token || !phoneId || !to) {
        throw new Error("WhatsApp: access_token / phone_number_id / recipient missing");
      }
      const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: text },
        }),
      });
      const body = await res.text();
      if (!res.ok) throw new Error(`WhatsApp [${res.status}]: ${body}`);
      return;
    }
  }
}

Deno.serve(withSafeErrors('send-channel-notification', async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const caller = await getCaller(req);
    requireRole(caller, ['admin', 'hr_manager']);
    const rate = await checkRateLimit(`send-channel-notification:${caller.userId}`, CHANNEL_RATE);
    if (!rate.allowed) return rateLimitResponse(rate, corsHeaders);

    const payload = await req.json().catch(() => ({}));
    const message = typeof payload.message === "string" ? payload.message.trim() : "";
    if (!message || message.length > 4000) {
      return json({ error: "message must be 1-4000 characters" }, 400);
    }
    const requested: ChannelId[] = Array.isArray(payload.channels)
      ? payload.channels.filter((c: string) => CHANNELS.includes(c as ChannelId))
      : CHANNELS;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: rows, error } = await admin
      .from("integration_settings")
      .select("provider, settings, is_active")
      .in("provider", requested);
    if (error) throw error;

    const results: Record<string, { ok: boolean; error?: string }> = {};
    for (const row of rows ?? []) {
      if (!row.is_active) continue;
      const channel = row.provider as ChannelId;
      try {
        await dispatch(channel, (row.settings ?? {}) as Record<string, string>, message);
        results[channel] = { ok: true };
      } catch (e) {
        console.error(`channel ${channel} failed:`, e);
        results[channel] = { ok: false, error: "მოთხოვნის დამუშავება ვერ მოხერხდა" };
      }
    }

    if (Object.keys(results).length === 0) {
      return json({ error: "no_active_channels", results }, 400);
    }
    return json({ results });
  } catch (e) {
    const denied = authErrorResponse(e, corsHeaders);
    if (denied) return denied;
    console.error("send-channel-notification error:", e);
    return json({ error: "მოთხოვნის დამუშავება ვერ მოხერხდა" }, 500);
  }
}));
