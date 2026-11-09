import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendAndLogEmail } from '../_shared/send-and-log-email.ts'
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

    const { employeeId, password, loginUrl } = await req.json()
    if (!employeeId || typeof employeeId !== 'string' || !password || typeof password !== 'string') {
      return json({ error: 'employeeId and password are required' }, 400)
    }

    // Recipient is derived from trusted data, never from the browser.
    const { data: employee, error: employeeError } = await supabase
      .from('employees')
      .select('id, email, full_name')
      .eq('id', employeeId)
      .maybeSingle()

    if (employeeError || !employee?.email) {
      return json({ error: 'Employee not found' }, 404)
    }

    const result = await sendAndLogEmail('password-reset', employee.email, {
      templateData: {
        fullName: employee.full_name,
        email: employee.email,
        password,
        loginUrl: typeof loginUrl === 'string' ? loginUrl : undefined,
      },
      idempotencyKey: `password-reset-${employee.id}-${Date.now()}`,
    })

    return json({ success: result.sent, reason: result.sent ? undefined : result.reason })
  } catch (error) {
    console.error('send-employee-password-email failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    return json({ error: 'Failed to send email' }, 500)
  }
}))
