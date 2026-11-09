import { withSafeErrors } from '../_shared/safeErrors.ts';
// Public proxy to Smart Academy courses API (avoids preview fetch issues)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(withSafeErrors('smart-academy-proxy', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const limit = url.searchParams.get("limit") ?? "20";

    const upstream = await fetch(
      `https://smartacademy.ge/api/courses?limit=${encodeURIComponent(limit)}`,
      { headers: { Accept: "application/json" } }
    );

    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (e) {
    return new Response(
      JSON.stringify({ success: false, error: "fetch_failed" }),
      {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}));
