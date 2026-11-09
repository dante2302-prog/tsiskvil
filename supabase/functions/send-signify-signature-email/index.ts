import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendAndLogEmail } from '../_shared/send-and-log-email.ts'
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from '../_shared/rate-limiter.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { getCaller, authErrorResponse } from '../_shared/authz.ts'
import { allowedSigningUrl, canSendSigningEmail } from './security.ts'
import { z } from 'npm:zod@3.25.76'
const Body = z.object({ documentId: z.string().uuid(), recipientCode: z.string().min(1).max(255) }).strict()

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
}

Deno.serve(withSafeErrors('send-signify-signature-email', async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const rate = await checkRateLimit(`signify-email:${getClientIP(req)}`, RATE_LIMITS.STRICT)
  if (!rate.allowed) return rateLimitResponse(rate, corsHeaders)

  try {
    const caller = await getCaller(req)
    if (!caller.userId) return json({ error: 'Unauthorized' }, 401)
    const parsed = Body.safeParse(await req.json())
    if (!parsed.success) return json({ error: 'მოთხოვნა არავალიდურია' }, 400)
    const { documentId, recipientCode } = parsed.data
    const supabase = createClient(supabaseUrl, supabaseServiceKey, { auth: { persistSession: false } })

    // Recipient and signing link come from the stored signing request, not the browser.
    const { data: request, error: requestError } = await supabase
      .from('signify_signing_requests')
      .select('recipient_name, recipient_email, signing_url, document_id, initiated_by')
      .eq('document_id', documentId)
      .eq('recipient_code', recipientCode)
      .maybeSingle()

    if (requestError || !request?.recipient_email) {
      return json({ error: 'Signing request not found' }, 404)
    }

    if (!canSendSigningEmail(caller.roles, caller.userId, request.initiated_by)) return json({ error: 'Forbidden' }, 403)
    if (!allowedSigningUrl(request.signing_url)) return json({ error: 'ხელმოწერის ბმული არავალიდურია' }, 400)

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
    const denied = authErrorResponse(error, corsHeaders)
    if (denied) return denied
    console.error('send-signify-signature-email failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    return json({ error: 'Failed to send email' }, 500)
  }
}))
