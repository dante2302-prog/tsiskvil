import { withSafeErrors } from '../_shared/safeErrors.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { checkRateLimit, getClientIP, rateLimitResponse } from '../_shared/rate-limiter.ts';
import { NBG_RATE_LIMIT } from '../_shared/publicReadLimits.ts';
import { createRatesCache } from './cache.ts';

const URL_KA = 'https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/ka/json/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function fetchRates(): Promise<{ status: number; body: string }> {
  let cookie = '';
  // NBG uses a bot-protection cookie: the first request answers 307 with Set-Cookie,
  // the retry with that cookie returns the JSON payload.
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(URL_KA, {
      redirect: 'manual',
      headers: {
        'Accept': 'application/json',
        'User-Agent': UA,
        ...(cookie ? { Cookie: cookie } : {}),
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) {
        const pairs = setCookie.split(/,(?=[^;]+?=)/).map((c) => c.split(';')[0].trim());
        cookie = [cookie, ...pairs].filter(Boolean).join('; ');
      }
      await res.body?.cancel();
      continue;
    }

    return { status: res.status, body: await res.text() };
  }
  throw new Error('NBG service did not return data');
}

const cachedRates = createRatesCache(fetchRates);

Deno.serve(withSafeErrors('nbg-rates', async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const limit = await checkRateLimit(`nbg-rates:${getClientIP(req)}`, NBG_RATE_LIMIT);
    if (!limit.allowed) return rateLimitResponse(limit, corsHeaders);
    const { status, body } = await cachedRates();
    return new Response(body, {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=1800' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}));
