import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(withSafeErrors('employee-risk-prediction', async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

    // AI cache RPCs are service-only; never expose them to the caller client.
    const cacheClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }
    const userId = claimsData.claims.sub;

    // Check role
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    const isManagement = roles?.some((r: any) => r.role === "admin" || r.role === "hr_manager");
    if (!isManagement) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const { employee_id } = await req.json();
    if (!employee_id) {
      return new Response(JSON.stringify({ error: "employee_id is required" }), { status: 400, headers: corsHeaders });
    }

    // ===== AI CACHE CHECK =====
    // Cache risk assessments for 24h - same employee data rarely changes faster than that
    const cacheKey = `risk-prediction:${employee_id}:${new Date().toISOString().split('T')[0]}`;
    const { data: cachedData } = await cacheClient.rpc("get_ai_cache", { p_cache_key: cacheKey });
    if (cachedData) {
      console.log("[CACHE HIT]", cacheKey);
      return new Response(JSON.stringify({ ...cachedData, _cached: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch employee data
    const { data: employee } = await supabase
      .from("employees")
      .select("full_name, position, department, hire_date, status")
      .eq("id", employee_id)
      .single();

    if (!employee) {
      return new Response(JSON.stringify({ error: "Employee not found" }), { status: 404, headers: corsHeaders });
    }

    // Fetch attendance (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const { data: attendance } = await supabase
      .from("attendance")
      .select("date, status, check_in, check_out, lateness_justified")
      .eq("employee_id", employee_id)
      .gte("date", sixMonthsAgo.toISOString().split("T")[0])
      .order("date", { ascending: false })
      .limit(200);

    // Fetch evaluations
    const { data: evaluations } = await supabase
      .from("employee_evaluations")
      .select("overall_rating, performance_rating, evaluation_date")
      .eq("employee_id", employee_id)
      .order("evaluation_date", { ascending: false })
      .limit(10);

    // Fetch disciplinary actions
    const { data: disciplinary } = await supabase
      .from("disciplinary_actions")
      .select("action_type, severity, action_date, status")
      .eq("employee_id", employee_id)
      .order("action_date", { ascending: false })
      .limit(20);

    // Fetch leave requests (last year)
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const { data: leaves } = await supabase
      .from("leave_requests")
      .select("leave_type, start_date, end_date, status")
      .eq("employee_id", employee_id)
      .gte("start_date", oneYearAgo.toISOString().split("T")[0])
      .limit(50);

    // Build prompt
    const prompt = `გაანალიზე თანამშრომლის მონაცემები და შეაფასე მისი გათავისუფლების/burnout რისკი.

თანამშრომელი: ${employee.full_name}
პოზიცია: ${employee.position || "N/A"}
დეპარტამენტი: ${employee.department || "N/A"}
დასაქმების თარიღი: ${employee.hire_date || "N/A"}

დასწრება (ბოლო 6 თვე): ${JSON.stringify(attendance?.slice(0, 50) || [])}

შეფასებები: ${JSON.stringify(evaluations || [])}

დისციპლინური ჩანაწერები: ${JSON.stringify(disciplinary || [])}

შვებულებები (ბოლო წელი): ${JSON.stringify(leaves || [])}

გთხოვთ შეაფასოთ რისკი 0-დან 100-მდე და მიუთითოთ ფაქტორები და რეკომენდაციები ქართულ ენაზე.`;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI not configured" }), { status: 500, headers: corsHeaders });
    }

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "შენ ხარ HR ანალიტიკოსი. გაანალიზე თანამშრომლის მონაცემები და დააბრუნე რისკის შეფასება." },
          { role: "user", content: prompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "assess_risk",
              description: "Return employee risk assessment with score, level, factors, and recommendations",
              parameters: {
                type: "object",
                properties: {
                  risk_score: { type: "integer", description: "Risk score 0-100" },
                  risk_level: { type: "string", enum: ["low", "medium", "high", "critical"] },
                  risk_factors: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        factor: { type: "string", description: "Risk factor name in Georgian" },
                        impact: { type: "string", enum: ["low", "medium", "high"] },
                        description: { type: "string", description: "Description in Georgian" },
                      },
                      required: ["factor", "impact", "description"],
                    },
                  },
                  recommendations: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        title: { type: "string", description: "Recommendation title in Georgian" },
                        description: { type: "string", description: "Description in Georgian" },
                        priority: { type: "string", enum: ["low", "medium", "high"] },
                      },
                      required: ["title", "description", "priority"],
                    },
                  },
                },
                required: ["risk_score", "risk_level", "risk_factors", "recommendations"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "assess_risk" } },
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      if (status === 429) {
        return new Response(JSON.stringify({ error: "AI სერვისი დატვირთულია, სცადეთ მოგვიანებით" }), { status: 429, headers: corsHeaders });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI კრედიტები ამოიწურა" }), { status: 402, headers: corsHeaders });
      }
      return new Response(JSON.stringify({ error: "AI error" }), { status: 500, headers: corsHeaders });
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      return new Response(JSON.stringify({ error: "AI response invalid" }), { status: 500, headers: corsHeaders });
    }

    const result = JSON.parse(toolCall.function.arguments);

    // ===== SAVE TO CACHE (24h TTL) =====
    await cacheClient.rpc("set_ai_cache", {
      p_cache_key: cacheKey,
      p_function_name: "employee-risk-prediction",
      p_prompt_hash: employee_id,
      p_response: result,
      p_model: "google/gemini-2.5-flash",
      p_ttl_hours: 24,
    });

    // Save to database
    const { data: saved, error: saveError } = await supabase
      .from("employee_risk_assessments")
      .upsert({
        employee_id,
        risk_score: result.risk_score,
        risk_level: result.risk_level,
        risk_factors: result.risk_factors,
        recommendations: result.recommendations,
        assessed_at: new Date().toISOString(),
        assessed_by: userId,
      }, { onConflict: "employee_id" })
      .select()
      .single();

    if (saveError) {
      // If upsert fails (no unique constraint), just insert
      const { data: inserted, error: insertError } = await supabase
        .from("employee_risk_assessments")
        .insert({
          employee_id,
          risk_score: result.risk_score,
          risk_level: result.risk_level,
          risk_factors: result.risk_factors,
          recommendations: result.recommendations,
          assessed_at: new Date().toISOString(),
          assessed_by: userId,
        })
        .select()
        .single();

      if (insertError) {
        console.error("Save error:", insertError);
      }

      return new Response(JSON.stringify(inserted || result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify(saved || result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("Error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
