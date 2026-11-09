import { withSafeErrors } from '../_shared/safeErrors.ts';
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { getCaller, requireRole, authErrorResponse } from "../_shared/authz.ts";
import { checkRateLimit, rateLimitResponse } from "../_shared/rate-limiter.ts";

Deno.serve(withSafeErrors('gamification-insights', async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const caller = await getCaller(req);
    requireRole(caller, ["admin", "hr_manager"]);
    const limit = await checkRateLimit(`gamification-insights:${caller.userId}`, { maxRequests: 10, windowMs: 10 * 60 * 1000 });
    if (!limit.allowed) return rateLimitResponse(limit, corsHeaders);
  } catch (e) {
    return authErrorResponse(e, corsHeaders) ?? new Response(JSON.stringify({ error: "Service unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  try {
    const { stats, topEmployees, recentRedemptions } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not set" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const prompt = `შენ ხარ HR გემიფიკაციის ექსპერტი. გააანალიზე მონაცემები და მოამზადე მოკლე (5-7 ბულეტი) რეკომენდაცია ქართულად.

სტატისტიკა:
- გაცემული ქულები (ჯამი): ${stats?.totalPoints ?? 0}
- აქტიური მონაწილე: ${stats?.activeUsers ?? 0}
- მოლოდინში გამოსყიდვა: ${stats?.pendingRedemptions ?? 0}
- გაცემული ბეჯები: ${stats?.badgesAwarded ?? 0}

ტოპ 5 თანამშრომელი:
${(topEmployees || []).map((e: any, i: number) => `${i + 1}. ${e.full_name} — Lv.${e.level}, ${e.total_earned} ქულა`).join("\n")}

ბოლო გამოსყიდვები:
${(recentRedemptions || []).map((r: any) => `- ${r.reward} (${r.points}q, ${r.status})`).join("\n")}

გვითხარი:
1. რა მუშაობს კარგად?
2. რა საკითხებზე უნდა გავამახვილოთ ყურადღება (მაგ. დაბალი ჩართულობა, წვერო-მსგავსი distribution)?
3. 2-3 კონკრეტული, განხორციელებადი რეკომენდაცია engagement-ის გასაუმჯობესებლად.
4. რა ჯილდოები / ბეჯები / ჩელენჯები შემოგვაქვს ახალი?

გამოიყენე emoji-ები მხოლოდ ბულეტებად.`;

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "შენ ხარ HR-ის გამოცდილი ანალიტიკოსი. პასუხი ქართულად, მოკლედ." },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (resp.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (resp.status === 402) {
      return new Response(JSON.stringify({ error: "Payment required — add Lovable AI credits" }), {
        status: 402,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!resp.ok) {
      const t = await resp.text();
      console.error("AI gateway error:", resp.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    const insights = data?.choices?.[0]?.message?.content || "";

    return new Response(JSON.stringify({ insights }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("gamification-insights error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));
