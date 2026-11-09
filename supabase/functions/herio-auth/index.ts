import { withSafeErrors } from '../_shared/safeErrors.ts';
// Herio authentication edge function
// Actions: connect (save credentials + login), status, disconnect, refresh

import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { encryptPassword, decryptPassword } from "../_shared/herio-crypto.ts";
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const HERIO_BASE = "https://app-herio-mobile-api-easteur-dev.azurewebsites.net";

interface HerioLoginResponse {
  token?: string;
  userId?: string;
  expiresAt?: string;
  [key: string]: unknown;
}

class HerioAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function herioLogin(phoneNumber: string, password: string): Promise<HerioLoginResponse> {
  const res = await fetch(`${HERIO_BASE}/User/logIn`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phoneNumber, password }),
  });
  const text = await res.text();
  let data: HerioLoginResponse = {};
  try { data = JSON.parse(text); } catch { /* ignore */ }
  if (!res.ok) {
    // Map Herio errors to clear user-facing messages
    const title = (data as { title?: string }).title || "";
    let friendly = `Herio API შეცდომა (${res.status})`;
    if (/user not found|password not correct/i.test(title)) {
      friendly = "Herio-მ უარყო ავტორიზაცია: ტელეფონის ნომერი ან პაროლი არასწორია. გადაამოწმეთ რომ იყენებთ Herio Business აპლიკაციის credentials-ს (9-ნიშნა ნომერი ქვეყნის კოდის გარეშე).";
    } else if (title) {
      friendly = `Herio API: ${title}`;
    }
    throw new HerioAuthError(friendly, res.status);
  }
  return data;
}

Deno.serve(withSafeErrors('herio-auth', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const token = authHeader.replace("Bearer ", "");
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
  if (claimsError || !claimsData?.claims) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const userId = claimsData.claims.sub as string;

  // Rate limiting
  const ip = getClientIP(req);
  const rl = await checkRateLimit(`herio-auth:${userId}:${ip}`, RATE_LIMITS.STRICT);
  if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

  // Service-role client for writes
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  let body: { action?: string; phoneNumber?: string; email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const action = body.action ?? "status";
  const startedAt = Date.now();

  try {
    if (action === "status") {
      const { data, error } = await admin
        .from("herio_user_credentials")
        .select("email, herio_user_id, last_login_at, token_expires_at, is_active, last_error")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return new Response(
        JSON.stringify({
          connected: !!data,
          ...data,
          phoneNumber: data?.email ?? null,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "connect") {
      // accept phoneNumber (preferred) or email (legacy) — Herio expects phoneNumber
      const phone = (body.phoneNumber ?? body.email ?? "").replace(/\D/g, "");
      if (!phone || !body.password) {
        return new Response(JSON.stringify({ error: "Phone number and password required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (phone.length !== 9) {
        return new Response(JSON.stringify({ error: "Phone number must be exactly 9 digits (Georgian format, without country code)" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Try login to Herio
      const loginRes = await herioLogin(phone, body.password);
      const herioToken = loginRes.token ?? null;
      const herioUserId = loginRes.userId ?? null;

      // Encrypt password
      const { ciphertext, iv } = await encryptPassword(body.password);

      const { error: upsertError } = await admin
        .from("herio_user_credentials")
        .upsert({
          user_id: userId,
          email: phone, // store phone in email column for backward-compat
          password_encrypted: ciphertext,
          password_iv: iv,
          herio_user_id: herioUserId,
          token: herioToken,
          token_expires_at: loginRes.expiresAt ?? null,
          is_active: true,
          last_login_at: new Date().toISOString(),
          last_error: null,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });

      if (upsertError) throw upsertError;

      await admin.from("herio_sync_log").insert({
        user_id: userId,
        endpoint: "/User/logIn",
        method: "POST",
        status_code: 200,
        duration_ms: Date.now() - startedAt,
      });

      return new Response(
        JSON.stringify({ success: true, herio_user_id: herioUserId }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "disconnect") {
      const { error } = await admin
        .from("herio_user_credentials")
        .delete()
        .eq("user_id", userId);
      if (error) throw error;
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "refresh") {
      const { data: creds, error } = await admin
        .from("herio_user_credentials")
        .select("email, password_encrypted, password_iv")
        .eq("user_id", userId)
        .maybeSingle();
      if (error || !creds) throw new Error("No credentials saved");

      const password = await decryptPassword(creds.password_encrypted, creds.password_iv);
      const loginRes = await herioLogin(creds.email, password);

      await admin
        .from("herio_user_credentials")
        .update({
          token: loginRes.token ?? null,
          herio_user_id: loginRes.userId ?? null,
          token_expires_at: loginRes.expiresAt ?? null,
          last_login_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("user_id", userId);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    // For Herio credential errors, return 200 with error payload so the client
    // surfaces the friendly message (Supabase invoke treats non-2xx as opaque)
    const isAuthError = err instanceof HerioAuthError && err.status >= 400 && err.status < 500;
    const httpStatus = isAuthError ? 200 : 500;

    await admin.from("herio_sync_log").insert({
      user_id: userId,
      endpoint: `/herio-auth/${action}`,
      method: "POST",
      status_code: err instanceof HerioAuthError ? err.status : 500,
      error_message: msg,
      duration_ms: Date.now() - startedAt,
    });
    if (action === "connect" || action === "refresh") {
      await admin
        .from("herio_user_credentials")
        .update({ last_error: msg.slice(0, 500) })
        .eq("user_id", userId);
    }
    return new Response(JSON.stringify({ error: msg }), {
      status: httpStatus,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
