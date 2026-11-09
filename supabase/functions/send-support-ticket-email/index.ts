import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendAndLogEmail } from '../_shared/send-and-log-email.ts'
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from '../_shared/rate-limiter.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

// Server-configured recipient — never taken from the request.
const NOTIFY_EMAIL = Deno.env.get('SUPPORT_EMAIL')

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

function clamp(value: unknown, max: number): string {
  return typeof value === 'string' ? value.slice(0, max) : ''
}

Deno.serve(withSafeErrors('send-support-ticket-email', async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const rate = await checkRateLimit(`support-email:${getClientIP(req)}`, RATE_LIMITS.STRICT)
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
    const ticketTitle = clamp(body.ticketTitle, 200)
    if (!ticketTitle) {
      return json({ error: 'ticketTitle is required' }, 400)
    }

    if (!NOTIFY_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(NOTIFY_EMAIL)) {
      throw new Error('SUPPORT_EMAIL is missing or invalid')
    }
    const result = await sendAndLogEmail('support-ticket', NOTIFY_EMAIL, {
      templateData: {
        ticketTitle,
        category: clamp(body.category, 100),
        priority: clamp(body.priority, 100),
        description: clamp(body.description, 5000),
        createdBy: userData.user.email ?? 'unknown',
      },
      idempotencyKey: `support-ticket-${userData.user.id}-${clamp(body.idempotencySeed, 100) || Date.now()}`,
    })

    return json({ success: result.sent })
  } catch (error) {
    console.error('send-support-ticket-email failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    return json({ error: 'Failed to send email' }, 500)
  }
}))
