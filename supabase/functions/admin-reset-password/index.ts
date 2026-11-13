import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from 'npm:zod@3.25.76';
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";
import { getCaller, requireRole } from '../_shared/authz.ts';
import { assertTargetAllowed, accountErrorResponse } from '../_shared/accountManagement.ts';
import { recoveryRedirect } from '../_shared/recoveryRedirect.ts';

const schema = z.object({ email: z.string().trim().email().max(255) });
serve(withSafeErrors('admin-reset-password', async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  try {
    const caller = await getCaller(req);
    requireRole(caller, ['admin', 'hr_manager']);
    const limit = await checkRateLimit(`admin-reset:${getClientIP(req)}`, RATE_LIMITS.VERY_STRICT);
    if (!limit.allowed) return rateLimitResponse(limit, corsHeaders);
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return new Response(JSON.stringify({ error: 'მონაცემები არასწორია' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
    const email = parsed.data.email.toLowerCase();
    const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // Resolve the verified Auth account before sending anything; paginate to avoid silently missing targets.
    let target: { id: string; email?: string } | undefined;
    for (let page = 1; ; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      target = data.users.find(user => user.email?.toLowerCase() === email);
      if (target || data.users.length < 1000) break;
    }
    if (target) {
      const { data: roles, error } = await admin.from('user_roles').select('role').eq('user_id', target.id);
      if (error) throw error;
      assertTargetAllowed(caller.roles, (roles ?? []).map(row => row.role));
      // Force the in-app "change your password" prompt after an admin reset.
      const { error: flagError } = await admin.from('employees').update({ has_changed_password: false }).eq('user_id', target.id);
      if (flagError) throw flagError;
      const { error: recoveryError } = await admin.auth.resetPasswordForEmail(email, { redirectTo: recoveryRedirect(req.headers.get('origin') ?? undefined) });
      if (recoveryError) throw recoveryError;
    }
    return new Response(JSON.stringify({ success: true, message: 'თუ ანგარიში არსებობს, აღდგენის ბმული გაიგზავნება' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return accountErrorResponse(error, corsHeaders);
  }
}));
