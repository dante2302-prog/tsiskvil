import { withSafeErrors } from '../_shared/safeErrors.ts';
import { corsHeaders } from "npm:@supabase/supabase-js@2.95.0/cors";
import { AuthError, getCaller } from "../_shared/authz.ts";
import { DocumentRequest, requireDocumentRole } from "./security.ts";

Deno.serve(withSafeErrors('ai-generate-hr-document', async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const caller = await getCaller(req);
    requireDocumentRole(caller);
    if (!caller.userClient) throw new AuthError(401, "Unauthorized");
    if (req.method !== "POST") {
      return new Response(JSON.stringify({ error: "მოთხოვნა ვერ დამუშავდა" }), {
        status: 405, headers: { ...corsHeaders, "Content-Type": "application/json", Allow: "POST, OPTIONS" },
      });
    }

    const parsed = DocumentRequest.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "templateCode და answers სავალდებულოა" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { templateCode, answers } = parsed.data;

    const { data: tpl, error: tplErr } = await caller.userClient
      .from("ai_document_templates")
      .select("system_prompt, name_ka, questions_schema")
      .eq("code", templateCode)
      .eq("is_active", true)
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

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!lovableApiKey) throw new Error("AI configuration unavailable");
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
  } catch (e: unknown) {
    if (e instanceof AuthError) {
      return new Response(JSON.stringify({ error: e.status === 401 ? "გთხოვთ, გაიაროთ ავტორიზაცია" : "ამ მოქმედების შესრულების უფლება არ გაქვთ" }), {
        status: e.status, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    console.error("ai-generate-hr-document error:", e);
    return new Response(JSON.stringify({ error: "დოკუმენტის გენერაცია ვერ მოხერხდა. სცადეთ მოგვიანებით." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
