import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { employeeId, contractType, position, salary, startDate, endDate, additionalTerms } = await req.json();

    console.log("Generating contract for employee:", employeeId);

    // Fetch employee details
    const { data: employee, error: employeeError } = await supabase
      .from("employees")
      .select("full_name, email, phone, department")
      .eq("id", employeeId)
      .single();

    if (employeeError) throw employeeError;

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
    console.error("Error in generate-contract function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
});
