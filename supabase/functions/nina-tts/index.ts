import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { checkRateLimit, rateLimitResponse } from "../_shared/rate-limiter.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/audio/speech";
const TTS_MODEL = "google/gemini-3.1-flash-tts-preview";
const DEFAULT_VOICE = "Kore";
const MAX_TEXT_LENGTH = 3000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return json({ error: "Unauthorized" }, 401);
    }
    const userId = claimsData.claims.sub as string;

    const rateLimitResult = checkRateLimit(`nina-tts:${userId}`, { maxRequests: 10, windowMs: 60000 });
    if (!rateLimitResult.allowed) {
      return rateLimitResponse(rateLimitResult, corsHeaders);
    }

    const { text, voice } = await req.json();

    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return json({ error: "Text is required" }, 400);
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return json({ error: `Text too long (max ${MAX_TEXT_LENGTH} characters)` }, 400);
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return json({ error: "TTS is not configured" }, 500);
    }

    const body = {
      model: TTS_MODEL,
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: typeof voice === "string" && voice ? voice : DEFAULT_VOICE } },
        },
      },
      // Buffered full audio file (WAV) — simplest reliable playback in the browser.
      stream_format: "audio",
    };

    // Only 429/5xx are retryable; everything else is terminal.
    let upstream: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      upstream = await fetch(GATEWAY_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (upstream.ok) break;
      if (upstream.status !== 429 && upstream.status < 500) break;
      if (attempt === 2) break;
      const retryAfter = Number(upstream.headers.get("Retry-After"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : 500 * Math.pow(2, attempt) + Math.random() * 250;
      await new Promise((r) => setTimeout(r, delay));
    }

    if (!upstream || !upstream.ok) {
      const status = upstream?.status ?? 500;
      const details = upstream ? await upstream.text() : "no response";
      console.error(`Gateway speech request failed [${status}]: ${details}`);
      return json({ error: "Speech generation failed", status, details }, status);
    }

    const audioBuffer = await upstream.arrayBuffer();
    const contentType = upstream.headers.get("Content-Type") ?? "audio/wav";
    console.log(`TTS ok for user ${userId}, bytes: ${audioBuffer.byteLength}, type: ${contentType}`);

    return json({
      audioContent: base64Encode(audioBuffer),
      mimeType: contentType.split(";")[0].trim(),
    });
  } catch (error) {
    console.error("Error in nina-tts function:", error);
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
