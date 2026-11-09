import { withSafeErrors } from '../_shared/safeErrors.ts';
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCaller, requireRole, authErrorResponse } from "../_shared/authz.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

serve(withSafeErrors('analyze-cv-match', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const caller = await getCaller(req);
    requireRole(caller, ["admin", "hr_manager", "department_manager"]);
    const { candidateId, vacancyId } = await req.json();
    
    if (!candidateId || !vacancyId) {
      return new Response(
        JSON.stringify({ error: "candidateId and vacancyId are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Try Lovable AI first, fallback to OpenAI
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    if (!LOVABLE_API_KEY && !OPENAI_API_KEY) {
      throw new Error("No AI API key configured (LOVABLE_API_KEY or OPENAI_API_KEY)");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the caller can see both records under RLS before using service access.
    const [{ data: visCand }, { data: visVac }] = await Promise.all([
      caller.userClient!.from("candidates").select("id").eq("id", candidateId).maybeSingle(),
      caller.userClient!.from("job_vacancies").select("id").eq("id", vacancyId).maybeSingle(),
    ]);
    if (!visCand || !visVac) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Fetch candidate data
    const { data: candidate, error: candidateError } = await supabase
      .from("candidates")
      .select("full_name, email, phone, cover_letter, resume_file_path")
      .eq("id", candidateId)
      .single();

    if (candidateError) throw candidateError;

    // Fetch vacancy data
    const { data: vacancy, error: vacancyError } = await supabase
      .from("job_vacancies")
      .select("title, description, requirements, employment_type, experience_level")
      .eq("id", vacancyId)
      .single();

    if (vacancyError) throw vacancyError;

    // Download and read resume if it exists
    let resumeText = "";
    if (candidate.resume_file_path) {
      try {
        const { data: resumeData, error: resumeError } = await supabase.storage
          .from("candidate-resumes")
          .download(candidate.resume_file_path);

        if (!resumeError && resumeData) {
          resumeText = await resumeData.text();
        }
      } catch (e) {
        console.log("Could not read resume file:", e);
      }
    }

    // Prepare AI prompt
    const systemPrompt = `თქვენ ხართ HR ექსპერტი რომელიც აანალიზებს CV-ებს და აფასებს მათ შესაბამისობას job description-თან.
თქვენი დავალებაა:
1. გააანალიზოთ კანდიდატის CV და სამოტივაციო წერილი
2. შეადაროთ ვაკანსიის მოთხოვნებს
3. მიეცით ქულა 0-დან 100-მდე რამდენად შეეფერება კანდიდატი ამ ვაკანსიას
4. მოკლედ ახსენით რატომ მიიღო ეს ქულა

დააბრუნეთ ქულა და ანალიზი.`;

    const userPrompt = `
**ვაკანსია:**
სათაური: ${vacancy.title}
აღწერა: ${vacancy.description || "არ არის მითითებული"}
მოთხოვნები: ${vacancy.requirements || "არ არის მითითებული"}
დასაქმების ტიპი: ${vacancy.employment_type}
გამოცდილება: ${vacancy.experience_level || "არ არის მითითებული"}

**კანდიდატი:**
სახელი: ${candidate.full_name}
ელ. ფოსტა: ${candidate.email}
ტელეფონი: ${candidate.phone || "არ არის მითითებული"}
სამოტივაციო წერილი: ${candidate.cover_letter || "არ არის მითითებული"}
CV ტექსტი: ${resumeText || "CV ფაილი ვერ მოიძებნა ან ვერ წაკითხულა"}

გთხოვთ შეაფასოთ ეს კანდიდატი და მიეცით:
1. ქულა 0-დან 100-მდე
2. მოკლე ანალიზი (2-3 წინადადება) რატომ მიიღო ეს ქულა
`;

    const tools = [
      {
        type: "function",
        function: {
          name: "evaluate_candidate",
          description: "შეაფასეთ კანდიდატი და დააბრუნეთ ქულა და ანალიზი",
          parameters: {
            type: "object",
            properties: {
              score: {
                type: "number",
                description: "ქულა 0-დან 100-მდე",
              },
              analysis: {
                type: "string",
                description: "მოკლე ანალიზი რატომ მიიღო ეს ქულა",
              },
            },
            required: ["score", "analysis"],
            additionalProperties: false,
          },
        },
      },
    ];

    // ===== AI CACHE CHECK =====
    const promptHash = await sha256(systemPrompt + userPrompt);
    const cacheKey = `cv-match:${candidateId}:${vacancyId}:${promptHash.slice(0, 16)}`;
    const { data: cached } = await supabase.rpc('get_ai_cache', { p_cache_key: cacheKey });
    if (cached?.score !== undefined) {
      console.log('[CACHE HIT]', cacheKey);
      // Still update candidate record from cache (cheap DB op vs expensive AI call)
      await supabase
        .from("candidates")
        .update({ match_score: cached.score, ai_analysis: cached.analysis })
        .eq("id", candidateId);
      return new Response(
        JSON.stringify({ score: cached.score, analysis: cached.analysis, _cached: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let response;

    if (LOVABLE_API_KEY) {
      // Use Lovable AI Gateway
      response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          tools,
          tool_choice: { type: "function", function: { name: "evaluate_candidate" } },
        }),
      });
    } else {
      // Use OpenAI
      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          tools,
          tool_choice: { type: "function", function: { name: "evaluate_candidate" } },
        }),
      });
    }

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required, please add funds to your AI workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI API error:", response.status, errorText);
      throw new Error("AI API error");
    }

    const aiResponse = await response.json();
    const toolCall = aiResponse.choices[0]?.message?.tool_calls?.[0];
    
    if (!toolCall) {
      throw new Error("No tool call in AI response");
    }

    const result = JSON.parse(toolCall.function.arguments);
    const score = Math.round(Math.max(0, Math.min(100, result.score)));
    const analysis = result.analysis;

    // ===== SAVE TO CACHE (30 days TTL - CV/vacancy rarely change) =====
    await supabase.rpc('set_ai_cache', {
      p_cache_key: cacheKey,
      p_function_name: 'analyze-cv-match',
      p_prompt_hash: promptHash,
      p_response: { score, analysis },
      p_model: LOVABLE_API_KEY ? 'google/gemini-2.5-flash' : 'gpt-4o-mini',
      p_ttl_hours: 720,
    });

    // Update candidate with score and analysis
    const { error: updateError } = await supabase
      .from("candidates")
      .update({
        match_score: score,
        ai_analysis: analysis,
      })
      .eq("id", candidateId);

    if (updateError) throw updateError;

    return new Response(
      JSON.stringify({ score, analysis }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    const denied = authErrorResponse(error, corsHeaders);
    if (denied) return denied;
    console.error("analyze-cv-match error:", error?.message);
    return new Response(
      JSON.stringify({ error: "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));
