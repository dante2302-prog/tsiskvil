import { withSafeErrors } from '../_shared/safeErrors.ts';
// Kursi.ge Merchant API proxy
// Docs: https://docs.kursi.ge/merchant/
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Endpoint catalog — keeps proxy safe (whitelist only)
const ENDPOINTS: Record<
  string,
  { method: "GET" | "POST"; path: string; needs?: string[] }
> = {
  "create-order": { method: "POST", path: "/api/orders" },
  "get-orders-by-settlement": {
    method: "GET",
    path: "/api/orders/settlements/{settlementId}",
    needs: ["settlementId"],
  },
  "get-order-by-key": {
    method: "GET",
    path: "/api/orders/get-order/{idempotencyKey}",
    needs: ["idempotencyKey"],
  },
  "get-settlements": { method: "GET", path: "/api/settlements" },
  "get-settlement-details": {
    method: "GET",
    path: "/api/settlements/{settlementId}/details",
    needs: ["settlementId"],
  },
};

Deno.serve(withSafeErrors('kursi-api', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return j({ error: "Authorization required" }, 401);

    const sb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: cErr } = await sb.auth.getClaims(token);
    if (cErr || !claims?.claims) return j({ error: "Invalid token" }, 401);
    const userId = claims.claims.sub as string;

    const { data: roles } = await sb
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const allowed = roles?.some((r: any) =>
      ["admin", "hr_manager"].includes(r.role)
    );
    if (!allowed) return j({ error: "Insufficient permissions" }, 403);

    // Get merchant credentials
    const { data: settings } = await sb
      .from("integration_settings")
      .select("settings")
      .eq("provider", "kursi")
      .maybeSingle();

    const cfg = (settings?.settings ?? {}) as Record<string, any>;
    const apiToken = cfg.api_token;
    const baseUrl = (cfg.base_url || "https://api.kursi.ge").replace(/\/$/, "");
    if (!apiToken) {
      return j(
        {
          error:
            "Kursi.ge API token not configured. Go to Settings → Integrations.",
        },
        400
      );
    }

    const url = new URL(req.url);
    const endpoint = url.searchParams.get("endpoint") || "";
    const cfgEp = ENDPOINTS[endpoint];
    if (!cfgEp) {
      return j(
        { error: "Invalid endpoint", allowed: Object.keys(ENDPOINTS) },
        400
      );
    }

    let path = cfgEp.path;
    for (const p of cfgEp.needs ?? []) {
      const v = url.searchParams.get(p);
      if (!v) return j({ error: `${p} parameter required` }, 400);
      path = path.replace(`{${p}}`, encodeURIComponent(v));
    }

    // Forward extra query params (page, size, statuses, startDateFrom, endDateTo)
    const passthrough = [
      "page",
      "size",
      "statuses",
      "startDateFrom",
      "endDateTo",
    ];
    const qs = new URLSearchParams();
    for (const key of passthrough) {
      const vals = url.searchParams.getAll(key);
      for (const v of vals) qs.append(key, v);
    }
    const qsStr = qs.toString();
    if (qsStr) path += `?${qsStr}`;

    const body = cfgEp.method === "POST" ? await req.json().catch(() => ({})) : null;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiToken}`,
      "Content-Type": "application/json;charset=UTF-8",
      Accept: "application/json",
    };
    // Forward Idempotency-Key if client supplied one (for create-order)
    const idem = req.headers.get("x-idempotency-key");
    if (idem) headers["Idempotency-Key"] = idem;
    else if (cfgEp.method === "POST") headers["Idempotency-Key"] = crypto.randomUUID();

    const upstream = await fetch(`${baseUrl}${path}`, {
      method: cfgEp.method,
      headers,
      ...(body && cfgEp.method === "POST"
        ? { body: JSON.stringify(body) }
        : {}),
    });

    const text = await upstream.text();
    let payload: any;
    try { payload = text ? JSON.parse(text) : {}; } catch { payload = { raw: text }; }

    return new Response(JSON.stringify(payload), {
      status: upstream.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("kursi-api error", e);
    return j({ error: e?.message || "Internal error" }, 500);
  }
}));

function j(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
