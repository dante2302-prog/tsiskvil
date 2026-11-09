import { withSafeErrors } from '../_shared/safeErrors.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { getCaller, requireRole, authErrorResponse } from '../_shared/authz.ts';

// Fail closed: the existing demo identity has production employee/manager roles.
// Admin-only lockdown invalidates the previously exposed identity; public login
// remains disabled until a separate read-only demo dataset is provisioned.
Deno.serve(withSafeErrors('demo-login', async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.headers.get('x-demo-lockdown') === 'true') {
    try {
      const caller = await getCaller(req);
      requireRole(caller, ['admin']);
      const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
      const demoId = '4d4bb735-5edb-4872-9181-51c9d3f27a7f';
      const { data, error } = await admin.auth.admin.getUserById(demoId);
      if (error || data.user?.email !== 'demo@talentos.ge') throw new Error('Unknown demo identity');
      const { error: banError } = await admin.auth.admin.updateUserById(demoId, { ban_duration: '876000h' });
      if (banError) throw banError;
      const { error: roleError } = await admin.from('user_roles').delete().eq('user_id', demoId);
      if (roleError) throw roleError;
      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    } catch (error) {
      const denied = authErrorResponse(error, corsHeaders);
      if (denied) return denied;
      return new Response(JSON.stringify({ error: 'მოთხოვნის დამუშავება ვერ მოხერხდა' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
  }
  return new Response(JSON.stringify({ error: 'დემო დროებით მიუწვდომელია' }), {
    status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}));