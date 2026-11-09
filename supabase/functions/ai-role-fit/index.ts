import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(withSafeErrors('ai-role-fit', async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claims, error: cErr } = await supabase.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (cErr || !claims?.claims) return json({ error: "Unauthorized" }, 401);
    const userId = claims.claims.sub;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    if (!roles?.some((r: any) => r.role === "admin" || r.role === "hr_manager")) return json({ error: "Forbidden" }, 403);

    const { employee_id } = await req.json();
    if (!employee_id) return json({ error: "employee_id is required" }, 400);

    const { data: emp } = await supabase.from("employees").select("full_name, position, department, hire_date").eq("id", employee_id).single();
    if (!emp) return json({ error: "Employee not found" }, 404);

    const [evals, skills, positions, departments, trainings] = await Promise.all([
      supabase.from("employee_evaluations").select("evaluation_date, overall_rating, performance_rating, teamwork_rating, communication_rating, leadership_rating, strengths, areas_for_improvement").eq("employee_id", employee_id).order("evaluation_date", { ascending: false }).limit(5),
      supabase.from("employee_skills").select("level, skills(name_ka, category)").eq("employee_id", employee_id),
      supabase.from("positions").select("title, department_id, level, required_skills, responsibilities").eq("is_active", true).limit(80),
      supabase.from("departments").select("id, name").eq("is_active", true),
      supabase.from("training_enrollments").select("status, score").eq("employee_id", employee_id).limit(20),
    ]);

    const evList = evals.data || [];
    const skList = skills.data || [];
    const insufficient = evList.length === 0 && skList.length === 0;
    if (insufficient) {
      const row = { employee_id, current_fit: null, summary: "მონაცემები არასაკმარისია: თანამშრომელს არ აქვს შეფასება და უნარები. დაამატეთ შეფასება ან უნარები უნარების მატრიცაში.", top_matches: [], data_sufficient: false, created_by: userId };
      await supabase.from("employee_role_fit").insert(row);
      return json(row);
    }

    const deptName = new Map((departments.data || []).map((d: any) => [d.id, d.name]));
    const posList = (positions.data || []).map((p: any) => ({ title: p.title, department: deptName.get(p.department_id) || null, level: p.level, required_skills: p.required_skills, responsibilities: p.responsibilities?.slice(0, 200) }));
    const deptList = (departments.data || []).map((d: any) => d.name);

    const prompt = `თანამშრომელი: ${emp.full_name}, ამჟამინდელი პოზიცია: ${emp.position || "N/A"}, დეპარტამენტი: ${emp.department || "N/A"}.
შეფასებები (1-5): ${JSON.stringify(evList)}
უნარები (დონე 1-5): ${JSON.stringify(skList.map((s: any) => ({ skill: s.skills?.name_ka, category: s.skills?.category, level: s.level })))}
ტრენინგები: ${JSON.stringify(trainings.data || [])}
კომპანიის პოზიციები: ${JSON.stringify(posList)}
დეპარტამენტები: ${JSON.stringify(deptList)}

შეარჩიე 3 საუკეთესო როლი მხოლოდ ზემოთ ჩამოთვლილი პოზიციებიდან ან დეპარტამენტებიდან (ამჟამინდელის გარდა). ნუ გამოიგონებ მონაცემებს. უპასუხე ქართულად, მარტივად, ემოჯების და ** გარეშე.`;

    const KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!KEY) return json({ error: "AI not configured" }, 500);
    const ai = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        messages: [
          { role: "system", content: "შენ ხარ HR ანალიტიკოსი, რომელიც თანამშრომლის ძლიერ მხარეებს ადარებს კომპანიის როლებს და პოულობს, სად იქნებოდა ის ყველაზე ეფექტური." },
          { role: "user", content: prompt },
        ],
        tools: [{
          type: "function",
          function: {
            name: "role_fit",
            description: "Return role fit analysis",
            parameters: {
              type: "object",
              properties: {
                current_fit: { type: "integer", description: "0-100 fit with current role" },
                summary: { type: "string", description: "Short Georgian summary" },
                top_matches: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      role: { type: "string" },
                      department: { type: "string" },
                      fit: { type: "integer", description: "0-100" },
                      reason: { type: "string" },
                      gaps: { type: "string" },
                      training: { type: "string" },
                    },
                    required: ["role", "fit", "reason", "gaps", "training"],
                  },
                },
              },
              required: ["current_fit", "summary", "top_matches"],
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "role_fit" } },
      }),
    });
    if (!ai.ok) {
      if (ai.status === 429) return json({ error: "AI სერვისი დატვირთულია, სცადეთ მოგვიანებით" }, 429);
      if (ai.status === 402) return json({ error: "AI კრედიტები ამოიწურა" }, 402);
      return json({ error: "AI ანალიზი ვერ მოხერხდა" }, 500);
    }
    const data = await ai.json();
    const call = data.choices?.[0]?.message?.tool_calls?.[0];
    if (!call) return json({ error: "AI ანალიზი ვერ მოხერხდა" }, 500);
    const r = JSON.parse(call.function.arguments);
    const row = {
      employee_id,
      current_fit: Math.max(0, Math.min(100, Math.round(r.current_fit ?? 0))),
      summary: r.summary || "",
      top_matches: (r.top_matches || []).slice(0, 3),
      data_sufficient: true,
      created_by: userId,
    };
    await supabase.from("employee_role_fit").insert(row);
    return json(row);
  } catch (e) {
    console.error("ai-role-fit error:", e);
    return json({ error: "AI ანალიზი ვერ მოხერხდა" }, 500);
  }
}));
