import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(withSafeErrors('ai-performance-review', async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }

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

    // Fetch employee
    const { data: employee } = await supabase
      .from("employees")
      .select("full_name, position, department, hire_date")
      .eq("id", employee_id)
      .single();

    if (!employee) {
      return new Response(JSON.stringify({ error: "Employee not found" }), { status: 404, headers: corsHeaders });
    }

    // Fetch all evaluations
    const { data: evaluations } = await supabase
      .from("employee_evaluations")
      .select("*")
      .eq("employee_id", employee_id)
      .order("evaluation_date", { ascending: true });

    if (!evaluations || evaluations.length === 0) {
      return new Response(JSON.stringify({ error: "No evaluations found" }), { status: 404, headers: corsHeaders });
    }

    // Fetch training enrollments
    const { data: trainings } = await supabase
      .from("training_enrollments")
      .select("training_id, status, completion_date, score")
      .eq("employee_id", employee_id)
      .limit(20);

    const prompt = `გაანალიზე თანამშრომლის შეფასებების ისტორია და შექმენი ეფექტურობის ანალიზი.

თანამშრომელი: ${employee.full_name}
პოზიცია: ${employee.position || "N/A"}
დეპარტამენტი: ${employee.department || "N/A"}
დასაქმების თარიღი: ${employee.hire_date || "N/A"}

შეფასებების ისტორია (ქრონოლოგიურად):
${evaluations.map((e: any) => `
თარიღი: ${e.evaluation_date}
მთლიანი: ${e.overall_rating}/5, ეფექტურობა: ${e.performance_rating}/5, გუნდური: ${e.teamwork_rating}/5, კომუნიკაცია: ${e.communication_rating}/5, ლიდერობა: ${e.leadership_rating}/5
ძლიერი მხარეები: ${e.strengths || "N/A"}
გასაუმჯობესებელი: ${e.areas_for_improvement || "N/A"}
მიზნები: ${e.goals || "N/A"}
`).join("\n---\n")}

ტრეინინგები: ${JSON.stringify(trainings || [])}

გთხოვთ შეაფასოთ ქართულ ენაზე.`;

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
          { role: "system", content: "შენ ხარ HR ანალიტიკოსი. გაანალიზე თანამშრომლის შეფასებები და დააბრუნე ეფექტურობის ანალიზი განვითარების გეგმით." },
          { role: "user", content: prompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "analyze_performance",
              description: "Return performance analysis with strengths, weaknesses, development plan, and trend",
              parameters: {
                type: "object",
                properties: {
                  overall_assessment: { type: "string", description: "Overall assessment summary in Georgian" },
                  trend: { type: "string", enum: ["improving", "stable", "declining"], description: "Performance trend" },
                  strengths: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        area: { type: "string", description: "Strength area in Georgian" },
                        description: { type: "string", description: "Description in Georgian" },
                      },
                      required: ["area", "description"],
                    },
                  },
                  weaknesses: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        area: { type: "string", description: "Weakness area in Georgian" },
                        description: { type: "string", description: "Description in Georgian" },
                        suggestion: { type: "string", description: "Improvement suggestion in Georgian" },
                      },
                      required: ["area", "description", "suggestion"],
                    },
                  },
                  development_plan: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        goal: { type: "string", description: "Development goal in Georgian" },
                        timeline: { type: "string", description: "Timeline in Georgian" },
                        actions: { type: "string", description: "Actions to take in Georgian" },
                      },
                      required: ["goal", "timeline", "actions"],
                    },
                  },
                },
                required: ["overall_assessment", "trend", "strengths", "weaknesses", "development_plan"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "analyze_performance" } },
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

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
