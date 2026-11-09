import { withSafeErrors } from '../_shared/safeErrors.ts';
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple deterministic hash for cache keys
async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(withSafeErrors('ai-feedback-recommendation', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // ===== AUTH CHECK =====
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const authClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    const { data: userData, error: authErr } = await authClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    );
    if (authErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { feedbackType, subject, description } = await req.json();

    // Try Lovable AI first, fallback to OpenAI
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');

    if (!LOVABLE_API_KEY && !OPENAI_API_KEY) {
      throw new Error('No AI API key configured (LOVABLE_API_KEY or OPENAI_API_KEY)');
    }

    // ===== AI CACHE CHECK =====
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );
    const promptHash = await sha256(`${feedbackType}|${subject}|${description}`);
    const cacheKey = `feedback-rec:${promptHash}`;
    const { data: cached } = await supabase.rpc('get_ai_cache', { p_cache_key: cacheKey });
    if (cached?.recommendation) {
      console.log('[CACHE HIT]', cacheKey);
      return new Response(
        JSON.stringify({ recommendation: cached.recommendation, _cached: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    const systemPrompt = `თქვენ ხართ HR კონსულტანტი ქართულ კომპანიაში. 
თანამშრომლის უკუკავშირის საფუძველზე, გთხოვთ მოკლედ და კონკრეტულად შესთავაზოთ:
1. პრობლემის ანალიზი
2. რეკომენდებული ნაბიჯები HR-ისთვის
3. სავარაუდო ვადები გადაწყვეტისთვის

პასუხი უნდა იყოს ქართულ ენაზე, პროფესიონალური და კონკრეტული.`;

    const userPrompt = `უკუკავშირის ტიპი: ${feedbackType}
თემა: ${subject}
აღწერა: ${description}`;

    let recommendation: string;

    if (LOVABLE_API_KEY) {
      // Use Lovable AI Gateway
      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Lovable AI Gateway error:', response.status, errorText);
        
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
          );
        }
        
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ error: 'Payment required. Please add credits to your AI workspace.' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
          );
        }
        
        throw new Error(`Lovable AI Gateway returned ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      recommendation = data.choices?.[0]?.message?.content || 'რეკომენდაციის გენერირება ვერ მოხერხდა';
    } else {
      // Use OpenAI
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('OpenAI API error:', response.status, errorText);
        throw new Error(`OpenAI API returned ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      recommendation = data.choices?.[0]?.message?.content || 'რეკომენდაციის გენერირება ვერ მოხერხდა';
    }

    // ===== SAVE TO CACHE (7 days TTL) =====
    await supabase.rpc('set_ai_cache', {
      p_cache_key: cacheKey,
      p_function_name: 'ai-feedback-recommendation',
      p_prompt_hash: promptHash,
      p_response: { recommendation },
      p_model: LOVABLE_API_KEY ? 'google/gemini-2.5-flash' : 'gpt-4o-mini',
      p_ttl_hours: 168,
    });

    return new Response(
      JSON.stringify({ recommendation }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
}));
