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

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const rate = await checkRateLimit(`signify-email:${getClientIP(req)}`, RATE_LIMITS.STRICT)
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

    const { documentId, recipientCode } = await req.json()
    if (!documentId || typeof documentId !== 'string' || !recipientCode) {
      return json({ error: 'documentId and recipientCode are required' }, 400)
    }

    // Recipient and signing link come from the stored signing request, not the browser.
    const { data: request, error: requestError } = await supabase
      .from('signify_signing_requests')
      .select('recipient_name, recipient_email, signing_url, document_id')
      .eq('document_id', documentId)
      .eq('recipient_code', recipientCode)
      .maybeSingle()

    if (requestError || !request?.recipient_email) {
      return json({ error: 'Signing request not found' }, 404)
    }

    const { data: document } = await supabase
      .from('documents')
      .select('title')
      .eq('id', documentId)
      .maybeSingle()

    const result = await sendAndLogEmail('signify-signature-request', request.recipient_email, {
      templateData: {
        recipientName: request.recipient_name,
        documentTitle: document?.title,
        signingUrl: request.signing_url ?? undefined,
      },
      idempotencyKey: `signify-${documentId}-${recipientCode}`,
    })

    return json({ success: result.sent })
  } catch (error) {
    console.error('send-signify-signature-email failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    return json({ error: 'Failed to send email' }, 500)
  }
})
