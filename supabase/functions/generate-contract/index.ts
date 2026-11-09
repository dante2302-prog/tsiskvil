import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { getCaller, requireRole, authErrorResponse } from "../_shared/authz.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(withSafeErrors('generate-contract', async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const caller = await getCaller(req);
    requireRole(caller, ["admin", "hr_manager", "department_manager"]);
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;

    const body = await req.json().catch(() => ({}));
    const { employeeId, contractType, position, salary, startDate, endDate, additionalTerms } = body ?? {};
    const isUuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
    const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
    const salaryNum = Number(salary);
    if (!isUuid(employeeId) || !["permanent", "fixed_term", "probation", "freelance", "intern", "service"].includes(contractType) ||
        typeof position !== "string" || position.length < 1 || position.length > 200 ||
        !Number.isFinite(salaryNum) || salaryNum < 0 || salaryNum > 10_000_000 || !isDate(startDate) ||
        (endDate && !isDate(endDate)) || (additionalTerms && (typeof additionalTerms !== "string" || additionalTerms.length > 5000))) {
      return new Response(JSON.stringify({ error: "Invalid input" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Fetch employee with the CALLER's permissions (RLS enforces branch/department scope).
    const { data: employee, error: employeeError } = await caller.userClient!
      .from("employees")
      .select("full_name, email, phone, department")
      .eq("id", employeeId)
      .maybeSingle();

    if (employeeError || !employee) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Create contract generation prompt
    const prompt = `გენერირება შრომითი ხელშეკრულების საქართველოს კანონმდებლობის შესაბამისად.

თანამშრომლის დეტალები:
- სახელი: ${employee.full_name}
- ელ-ფოსტა: ${employee.email}
- ტელეფონი: ${employee.phone || "მითითებული არ არის"}
- დეპარტამენტი: ${employee.department || "მითითებული არ არის"}
- პოზიცია: ${position}
- ხელფასი: ${salary} ₾
- დაწყების თარიღი: ${startDate}
${endDate ? `- დასრულების თარიღი: ${endDate}` : ""}
- ხელშეკრულების ტიპი: ${contractType === 'permanent' ? 'მუდმივი' : contractType === 'fixed_term' ? 'ვადიანი' : contractType === 'probation' ? 'საცდელი' : 'ფრილანსერი'}
${additionalTerms ? `\nდამატებითი პირობები:\n${additionalTerms}` : ""}

გთხოვთ შექმნათ სრული, პროფესიონალური შრომითი ხელშეკრულება შემდეგი სტრუქტურით:

1. ხელშეკრულების ნომერი და თარიღი
2. მხარეები (დამსაქმებელი და დასაქმებული)
3. საგანი
4. ხელშეკრულების მოქმედების ვადა
5. სამუშაო ადგილი და სამუშაო დრო
6. უფლება-მოვალეობები
7. ანაზღაურება
8. ხელშეკრულების შეწყვეტის პირობები
9. დამატებითი პირობები
10. მხარეთა რეკვიზიტები

ხელშეკრულება უნდა იყოს სრულად ქართულ ენაზე და შეესაბამებოდეს საქართველოს შრომის კოდექსს.`;

    // Call Lovable AI to generate contract
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: "თქვენ ხართ პროფესიონალი იურისტი, რომელიც სპეციალიზირებულია საქართველოს შრომის კანონმდებლობაში. თქვენი ამოცანაა შექმნათ სრულფასოვანი, იურიდიულად სწორი შრომითი ხელშეკრულებები."
          },
          {
            role: "user",
            content: prompt
          }
        ],
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "ბევრი მოთხოვნა. გთხოვთ სცადოთ მოგვიანებით." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "საჭიროა თანხის დამატება. გთხოვთ დაუკავშირდეთ ადმინისტრატორს." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error("AI generation failed");
    }

    const aiData = await aiResponse.json();
    const generatedContract = aiData.choices[0].message.content;

    console.log("Contract generated successfully");

    return new Response(
      JSON.stringify({ contract: generatedContract }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    const denied = authErrorResponse(error, corsHeaders);
    if (denied) return denied;
    console.error("Error in generate-contract function:", error?.message);
    return new Response(
      JSON.stringify({ error: "Internal error" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
}));
