import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/firebase_messaging';

interface PushRequest {
  title: string;
  body: string;
  type?: string;
  target_audience?: 'all' | 'specific' | 'role';
  employee_ids?: string[] | null;
  role?: string;
  data?: Record<string, string>;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // Auth: internal webhook secret OR signed-in admin/hr_manager
  const webhookSecret = req.headers.get('x-webhook-secret');
  let authorized = false;

  if (webhookSecret) {
    const { data } = await admin
      .schema('private')
      .from('push_config')
      .select('value')
      .eq('key', 'webhook_secret')
      .maybeSingle();
    authorized = !!data && data.value === webhookSecret;
  }

  if (!authorized) {
    const authHeader = req.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const anon = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: claimsData } = await anon.auth.getClaims(authHeader.replace('Bearer ', ''));
      const userId = claimsData?.claims?.sub;
      if (userId) {
        const { data: roles } = await admin
          .from('user_roles')
          .select('role')
          .eq('user_id', userId);
        authorized = !!roles?.some((r) => r.role === 'admin' || r.role === 'hr_manager');
      }
    }
  }

  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  let payload: PushRequest;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { title, body, target_audience = 'all', employee_ids, role, data } = payload;
  if (!title || !body) {
    return new Response(JSON.stringify({ error: 'title and body are required' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const lovableKey = Deno.env.get('LOVABLE_API_KEY');
  const fcmKey = Deno.env.get('FIREBASE_MESSAGING_API_KEY');
  if (!lovableKey || !fcmKey) {
    return new Response(JSON.stringify({ error: 'Push provider is not configured' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Resolve target user ids
  let userIds: string[] | null = null;
  if (target_audience === 'specific' && Array.isArray(employee_ids) && employee_ids.length > 0) {
    userIds = employee_ids;
  } else if (target_audience === 'role' && role) {
    const { data: roleRows } = await admin.from('user_roles').select('user_id').eq('role', role);
    userIds = (roleRows ?? []).map((r) => r.user_id);
  }

  let tokensQuery = admin.from('device_tokens').select('id, token');
  if (userIds && userIds.length > 0) {
    tokensQuery = tokensQuery.in('user_id', userIds);
  } else if (userIds && userIds.length === 0) {
    return new Response(JSON.stringify({ sent: 0, failed: 0 }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const { data: tokens, error: tokensError } = await tokensQuery;
  if (tokensError) {
    return new Response(JSON.stringify({ error: tokensError.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  let sent = 0;
  let failed = 0;
  const staleTokenIds: string[] = [];

  for (const row of tokens ?? []) {
    const res = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        'X-Connection-Api-Key': fcmKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token: row.token,
          notification: { title, body },
          data: { type: payload.type ?? 'general', ...(data ?? {}) },
        },
      }),
    });

    if (res.ok) {
      sent++;
    } else {
      failed++;
      const errBody = await res.text();
      console.error(`FCM send failed [${res.status}]: ${errBody}`);
      if (res.status === 404 || (res.status === 400 && errBody.includes('INVALID_ARGUMENT'))) {
        staleTokenIds.push(row.id);
      }
    }
  }

  // Clean up stale tokens
  if (staleTokenIds.length > 0) {
    await admin.from('device_tokens').delete().in('id', staleTokenIds);
  }

  return new Response(
    JSON.stringify({ sent, failed, removed_stale: staleTokenIds.length }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
  );
});
