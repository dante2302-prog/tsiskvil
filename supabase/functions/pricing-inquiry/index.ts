import { withSafeErrors } from '../_shared/safeErrors.ts';
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";
import { pricingInquirySchema } from "./security.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(withSafeErrors('pricing-inquiry', async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "მოთხოვნა დაუშვებელია" }, 405);
  const rate = await checkRateLimit(`pricing-inquiry:${getClientIP(req)}`, RATE_LIMITS.STRICT);
  if (!rate.allowed) return rateLimitResponse(rate, corsHeaders);
  try {
    const parsed = pricingInquirySchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: "მონაცემები არასწორია" }, 400);
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return json({ error: "მოთხოვნის დამუშავება ვერ მოხერხდა" }, 503);
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await admin.from("pricing_inquiries").insert(parsed.data);
    if (error) return json({ error: "მოთხოვნის დამუშავება ვერ მოხერხდა" }, 500);
    return json({ success: true });
  } catch {
    return json({ error: "მონაცემები არასწორია" }, 400);
  }
}));