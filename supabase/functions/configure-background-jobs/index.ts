import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { getCaller, requireRole, authErrorResponse } from '../_shared/authz.ts';

// Copy the generated secret server-to-server, without exposing it to the browser.
Deno.serve(withSafeErrors('configure-background-jobs', async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const caller = await getCaller(req);
    requireRole(caller, ['admin']);
    const cronSecret = Deno.env.get('CRON_SECRET');
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!cronSecret || !url || !key) throw new Error('Missing configuration');
    const admin = createClient(url, key);
    const { error } = await admin.from('background_job_config').upsert({
      id: true, function_base_url: `${url}/functions/v1`, cron_secret: cronSecret,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const denied = authErrorResponse(error, corsHeaders);
    if (denied) return denied;
    return new Response(JSON.stringify({ error: 'მოთხოვნის დამუშავება ვერ მოხერხდა' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}));