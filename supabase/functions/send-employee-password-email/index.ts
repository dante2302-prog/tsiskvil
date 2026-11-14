import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2'
import { recoveryRedirect } from '../_shared/recoveryRedirect.ts'
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from '../_shared/rate-limiter.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

Deno.serve(withSafeErrors('send-employee-password-email', async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const rate = await checkRateLimit(`pwd-email:${getClientIP(req)}`, RATE_LIMITS.VERY_STRICT)
  if (!rate.allowed) return rateLimitResponse(rate, corsHeaders)

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return json({ error: 'Unauthorized' }, 401)
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    })

    const token = authHeader.replace('Bearer ', '')
    const { data: userData, error: authError } = await supabase.auth.getUser(token)
    if (authError || !userData?.user) {
      return json({ error: 'Unauthorized' }, 401)
    }

    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)

    const allowed = roles?.some((r: { role: string }) => r.role === 'admin' || r.role === 'hr_manager')
    if (!allowed) {
      return json({ error: 'Forbidden' }, 403)
    }

    const { employeeId, loginUrl } = await req.json()
    if (!employeeId || typeof employeeId !== 'string') {
      return json({ error: 'employeeId is required' }, 400)
    }

    // Recipient is derived from trusted data, never from the browser.
    const { data: employee, error: employeeError } = await supabase
      .from('employees')
      .select('id, email, user_id')
      .eq('id', employeeId)
      .maybeSingle()

    if (employeeError || !employee?.email) {
      return json({ error: 'Employee not found' }, 404)
    }

    // Never email a password: send a one-time Auth recovery link instead.
    if (employee.user_id) {
      await supabase.from('employees').update({ has_changed_password: false }).eq('id', employee.id)
    }
    const { error: linkError } = await supabase.auth.resetPasswordForEmail(employee.email, {
      redirectTo: recoveryRedirect(typeof loginUrl === 'string' ? loginUrl : req.headers.get('origin') ?? undefined),
    })
    const result = { sent: !linkError, reason: linkError ? 'send_failed' : undefined }
    return json({ success: result.sent, reason: result.sent ? undefined : result.reason })
  } catch (error) {
    console.error('send-employee-password-email failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    return json({ error: 'Failed to send email' }, 500)
  }
}))
