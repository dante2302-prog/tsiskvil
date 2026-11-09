import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { getCaller, requireRole, authErrorResponse } from "../_shared/authz.ts";
import { checkRateLimit, rateLimitResponse } from "../_shared/rate-limiter.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(withSafeErrors('budget-forecast', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const caller = await getCaller(req);
    requireRole(caller, ["admin", "hr_manager"]);
    const limit = await checkRateLimit(`budget-forecast:${caller.userId}`, { maxRequests: 10, windowMs: 10 * 60 * 1000 });
    if (!limit.allowed) return rateLimitResponse(limit, corsHeaders);
  } catch (e) {
    return authErrorResponse(e, corsHeaders) ?? new Response(JSON.stringify({ error: "Service unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  try {
    const { year, quarter, departmentId, category } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch historical budget data
    let query = supabase
      .from("budget_plans")
      .select(`
        fiscal_year,
        fiscal_quarter,
        fiscal_month,
        category,
        planned_amount,
        actual_amount,
        variance,
        departments:department_id (name)
      `)
      .order("fiscal_year", { ascending: true })
      .order("fiscal_quarter", { ascending: true });

    if (category) {
      query = query.eq("category", category);
    }
    if (departmentId) {
      query = query.eq("department_id", departmentId);
    }

    const { data: historicalData, error } = await query;

    if (error) {
      console.error("Error fetching budget data:", error);
      throw new Error("Failed to fetch historical budget data");
    }

    if (!historicalData || historicalData.length === 0) {
      return new Response(
        JSON.stringify({ 
          error: "არ არის საკმარისი ისტორიული მონაცემები პროგნოზირებისთვის" 
        }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Prepare data summary for AI
    const dataSummary = historicalData.map(item => {
      const deptName = Array.isArray(item.departments) 
        ? item.departments[0]?.name 
        : (item.departments as any)?.name;
      
      return {
        year: item.fiscal_year,
        quarter: item.fiscal_quarter,
        month: item.fiscal_month,
        category: item.category,
        department: deptName || "ყველა",
        planned: item.planned_amount,
        actual: item.actual_amount,
        variance: item.variance || 0,
      };
    });

    const totalHistorical = historicalData.reduce((sum, item) => sum + item.actual_amount, 0);
    const avgPerPeriod = totalHistorical / historicalData.length;
    const latestYear = Math.max(...historicalData.map(d => d.fiscal_year));

    // Create AI prompt
    const systemPrompt = `შენ ხარ ფინანსური ანალიტიკოსი, რომელიც სპეციალიზდება ბიუჯეტის პროგნოზირებაში. 
გააანალიზე ისტორიული ბიუჯეტის მონაცემები და შექმენი რეალისტური პროგნოზი მომავალი პერიოდებისთვის.
გაითვალისწინე ტენდენციები, სეზონურობა და ზრდის ტემპები.
პასუხი უნდა იყოს ქართულ ენაზე და კონკრეტული.`;

    const userPrompt = `ისტორიული მონაცემები (${historicalData.length} ჩანაწერი):
${JSON.stringify(dataSummary, null, 2)}

საშუალო ხარჯი პერიოდში: ${avgPerPeriod.toFixed(2)} ₾
უახლესი წელი: ${latestYear}

გთხოვ, შექმენი დეტალური პროგნოზი შემდეგი პერიოდებისთვის:
- წელი: ${year}
${quarter ? `- კვარტალი: Q${quarter}` : ''}
${category ? `- კატეგორია: ${category}` : ''}

პროგნოზი უნდა შეიცავდეს:
1. პროგნოზირებულ თანხას (რაოდენობრივი)
2. დასაბუთებას (რატომ ასეთი პროგნოზი)
3. რისკების შეფასებას
4. რეკომენდაციებს

პასუხი მოაწყვე ასე:
ᲗᲐᲜᲮᲐ: [რიცხვი]
ᲓᲐᲡᲐᲑᲣᲗᲔᲑᲐ: [ახსნა]
ᲠᲘᲡᲙᲔᲑᲘ: [რისკების აღწერა]
ᲠᲔᲙᲝᲛᲔᲜᲓᲐᲪᲘᲔᲑᲘ: [რეკომენდაციების სია]`;

    console.log("Calling AI for budget forecast...");

    // Call Lovable AI
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI API error:", aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits to your workspace." }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI API error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const forecastText = aiData.choices?.[0]?.message?.content || "";

    console.log("AI forecast generated successfully");

    // Parse the AI response
    const amountMatch = forecastText.match(/ᲗᲐᲜᲮᲐ:\s*([\d,.]+)/);
    const justificationMatch = forecastText.match(/ᲓᲐᲡᲐᲑᲣᲗᲔᲑᲐ:\s*([^\n]+(?:\n(?!ᲠᲘᲡᲙᲔᲑᲘ:)[^\n]+)*)/);
    const risksMatch = forecastText.match(/ᲠᲘᲡᲙᲔᲑᲘ:\s*([^\n]+(?:\n(?!ᲠᲔᲙᲝᲛᲔᲜᲓᲐᲪᲘᲔᲑᲘ:)[^\n]+)*)/);
    const recommendationsMatch = forecastText.match(/ᲠᲔᲙᲝᲛᲔᲜᲓᲐᲪᲘᲔᲑᲘ:\s*([^\n]+(?:\n.+)*)/);

    const forecastedAmount = amountMatch 
      ? parseFloat(amountMatch[1].replace(/,/g, ''))
      : avgPerPeriod * 1.05; // Default: 5% increase

    return new Response(
      JSON.stringify({
        forecastedAmount,
        justification: justificationMatch?.[1]?.trim() || "პროგნოზი დაფუძნებულია ისტორიულ მონაცემებზე",
        risks: risksMatch?.[1]?.trim() || "სტანდარტული ბაზრის რისკები",
        recommendations: recommendationsMatch?.[1]?.trim() || "რეკომენდირებულია რეგულარული მონიტორინგი",
        fullAnalysis: forecastText,
        historicalAverage: avgPerPeriod,
        dataPoints: historicalData.length,
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error("Error in budget-forecast function:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
}));
