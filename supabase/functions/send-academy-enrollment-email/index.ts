import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendAndLogEmail } from '../_shared/send-and-log-email.ts'
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from '../_shared/rate-limiter.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// Fixed partner recipient — never taken from the request.
const NOTIFY_EMAIL = 'info@smartacademy.ge'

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

Deno.serve(withSafeErrors('send-academy-enrollment-email', async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const rate = await checkRateLimit(`academy-email:${getClientIP(req)}`, RATE_LIMITS.STRICT)
  if (!rate.allowed) return rateLimitResponse(rate, corsHeaders)

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return json({ error: 'Unauthorized' }, 401)
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    })
    const { data: userData, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', ''),
    )
    if (authError || !userData?.user) {
      return json({ error: 'Unauthorized' }, 401)
    }

    const body = await req.json()
    const enrollment = (body?.enrollment ?? {}) as Record<string, unknown>
    if (!enrollment.courseId || !enrollment.fullName) {
      return json({ error: 'enrollment data is incomplete' }, 400)
    }

    const result = await sendAndLogEmail('smart-academy-enrollment', NOTIFY_EMAIL, {
      templateData: enrollment,
      idempotencyKey: `smart-academy-${userData.user.id}-${enrollment.courseId}-${Date.now()}`,
    })

    return json({ success: result.sent })
  } catch (error) {
    console.error('send-academy-enrollment-email failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    return json({ error: 'Failed to send email' }, 500)
  }
}))
