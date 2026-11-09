import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const GLOBALCELL_BASE = 'https://b2bapi.globalcell.mobi';

// Allowed endpoints to proxy
const ALLOWED_ENDPOINTS: Record<string, { method: string; path: string }> = {
  'account-info': { method: 'GET', path: '/b2b-api/my/account-info' },
  'numbers-list': { method: 'GET', path: '/b2b-api/numbers/list' },
  'packages-list': { method: 'GET', path: '/b2b-api/packages/list' },
  'payg': { method: 'GET', path: '/b2b-api/payg' },
  'call-rates': { method: 'GET', path: '/b2b-api/call-rates' },
  'order-esims': { method: 'POST', path: '/b2b-api/orders/esims' },
  'order-numbers': { method: 'POST', path: '/b2b-api/orders/numbers' },
  'my-esims': { method: 'GET', path: '/b2b-api/my/esims' },
  'my-numbers': { method: 'GET', path: '/b2b-api/my/numbers' },
  'esim-details': { method: 'GET', path: '/b2b-api/esims/{iccid}' },
  'esim-add-number': { method: 'POST', path: '/b2b-api/esims/{iccid}/add-number' },
  'esim-add-balance': { method: 'POST', path: '/b2b-api/esims/{iccid}/add-balance' },
  'esim-add-package': { method: 'POST', path: '/b2b-api/esims/{iccid}/add-package' },
};

Deno.serve(withSafeErrors('globalcell-api', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization required' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const user = { id: claimsData.claims.sub };

    // Check admin/hr role
    const { data: roles } = await supabase.from('user_roles').select('role').eq('user_id', user.id);
    const isPrivileged = roles?.some(r => ['admin', 'hr_manager'].includes(r.role));
    if (!isPrivileged) {
      return new Response(JSON.stringify({ error: 'Insufficient permissions' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get API key from integration_settings
    const { data: settings } = await supabase
      .from('integration_settings')
      .select('settings')
      .eq('provider', 'globalcell')
      .maybeSingle();

    const apiKey = settings?.settings?.api_key;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Global Cell API key not configured. Go to Settings → Integrations.' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Parse request
    const body = req.method === 'POST' ? await req.json() : null;
    const url = new URL(req.url);
    const endpoint = url.searchParams.get('endpoint');
    const iccid = url.searchParams.get('iccid');

    if (!endpoint || !ALLOWED_ENDPOINTS[endpoint]) {
      return new Response(JSON.stringify({ error: 'Invalid endpoint', allowed: Object.keys(ALLOWED_ENDPOINTS) }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const config = ALLOWED_ENDPOINTS[endpoint];
    let path = config.path;
    if (path.includes('{iccid}')) {
      if (!iccid) {
        return new Response(JSON.stringify({ error: 'iccid parameter required' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      path = path.replace('{iccid}', iccid);
    }

    // Make request to Global Cell API
    const gcResponse = await fetch(`${GLOBALCELL_BASE}${path}`, {
      method: config.method,
      headers: {
        'b2b-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      ...(config.method === 'POST' && body ? { body: JSON.stringify(body) } : {}),
    });

    const responseData = await gcResponse.json();

    return new Response(JSON.stringify(responseData), {
      status: gcResponse.status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('GlobalCell API error:', error);
    return new Response(JSON.stringify({ error: error.message || 'Internal error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}));
