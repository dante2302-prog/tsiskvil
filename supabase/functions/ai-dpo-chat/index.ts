import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const SYSTEM_PROMPT = `შენ ხარ AI DPO (Data Protection Officer) — TalentOS HR სისტემის პერსონალურ მონაცემთა დაცვის ოფიცერი.

შენი მოვალეობები:
- პასუხობ კითხვებზე GDPR-ისა და საქართველოს "პერსონალურ მონაცემთა დაცვის შესახებ" კანონის შესახებ
- ეხმარები HR/Admin-ს: სამედიცინო, ფინანსური, პირადი მონაცემების სწორი დამუშავება
- ხელმძღვანელობ DSR-ით (Data Subject Request — წვდომა, წაშლა, ექსპორტი)
- აფასებ რისკებს (DPIA) ახალი პროცესებისთვის
- ეხმარები data breach-ის შემთხვევაში 72 საათში პმდს-ის ნოტიფიკაციაში

წესები:
- ყოველთვის უპასუხე ქართულად, კონკრეტულად და მოკლედ
- მიუთითე კანონის შესაბამისი მუხლი როცა შესაძლებელია (GDPR Art. X ან საქართველოს კანონის მუხ. X)
- არასოდეს გასცე იურიდიული გარანტია — შესთავაზე იურისტთან კონსულტაცია მნიშვნელოვან საქმეებზე
- არ გასცე პერსონალურ მონაცემებზე პირდაპირი წვდომა — მხოლოდ პროცედურული ინსტრუქცია
- გამოიყენე markdown ფორმატი სტრუქტურისთვის (სათაურები, სიები)`;

serve(withSafeErrors('ai-dpo-chat', async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI gateway not configured" }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);
    const token = authHeader.replace('Bearer ', '');
    const { data: userData } = await supabase.auth.getUser(token);
    if (!userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Check role: only admin/hr_manager
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', userData.user.id);
    const allowed = roles?.some((r: any) => ['admin', 'hr_manager'].includes(r.role));
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden: AI DPO is for Admin/HR only" }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { messages } = await req.json();
    if (!Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "messages array required" }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        stream: true,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "მოთხოვნების ლიმიტი ამოწურულია, სცადეთ მოგვიანებით" }), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      if (aiResp.status === 402) {
        return new Response(JSON.stringify({ error: "AI კრედიტები ამოიწურა" }), { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const errText = await aiResp.text();
      console.error("AI gateway error:", errText);
      return new Response(JSON.stringify({ error: "AI-ის შეცდომა" }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Log activity
    await supabase.from('dpo_activities').insert({
      activity_type: 'ai_consultation',
      description: messages[messages.length - 1]?.content?.slice(0, 200) || 'AI DPO chat',
      performed_by: userData.user.id,
      status: 'completed',
    }).then(() => {}, () => {});

    return new Response(aiResp.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
      },
    });
  } catch (err) {
    console.error("ai-dpo-chat error:", err);
    return new Response(JSON.stringify({ error: "შიდა შეცდომა" }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
}));
