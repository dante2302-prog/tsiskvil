import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { templateCode, answers } = await req.json();
    if (!templateCode || !answers) {
      return new Response(JSON.stringify({ error: "templateCode და answers სავალდებულოა" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: tpl, error: tplErr } = await supabase
      .from("ai_document_templates")
      .select("system_prompt, name_ka, questions_schema")
      .eq("code", templateCode)
      .single();

    if (tplErr || !tpl) {
      return new Response(JSON.stringify({ error: "შაბლონი ვერ მოიძებნა" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const questions = (tpl.questions_schema as any[]) || [];
    const answersText = questions
      .map((q) => `- ${q.label}: ${answers[q.key] ?? "(არ არის მითითებული)"}`)
      .join("\n");

    const userPrompt = `შეადგინე დოკუმენტი "${tpl.name_ka}" შემდეგი მონაცემების საფუძველზე:\n\n${answersText}\n\nდოკუმენტი დააბრუნე სრულად ქართულ ენაზე, Markdown ფორმატით. დაიწყე სათაურით (# ...), მოიცავდეს ყველა საჭირო მუხლს, რეკვიზიტებს და ხელმოწერების ბლოკს.`;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${lovableApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: tpl.system_prompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!aiRes.ok) {
      if (aiRes.status === 429) {
        return new Response(JSON.stringify({ error: "ბევრი მოთხოვნა. სცადეთ მოგვიანებით." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiRes.status === 402) {
        return new Response(JSON.stringify({ error: "AI კრედიტი ამოიწურა. დაუკავშირდით ადმინისტრატორს." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error(`AI gateway error: ${aiRes.status}`);
    }

    const aiData = await aiRes.json();
    const content = aiData.choices?.[0]?.message?.content ?? "";

    return new Response(JSON.stringify({ content }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("ai-generate-hr-document error:", e);
    return new Response(JSON.stringify({ error: e.message || "შიდა შეცდომა" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
