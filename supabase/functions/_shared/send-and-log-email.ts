import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  sendTemplateEmail,
  type SendTemplateEmailOptions,
  type SendTemplateEmailResult,
} from './transactional-email-templates/send-email.ts'

// Sends a registered template through Lovable's managed email API and records
// the outcome in public.email_send_log (kept as the app's own audit trail).
// A log write never decides the send result.
async function logSend(
  templateName: string,
  recipient: string,
  status: 'sent' | 'suppressed' | 'failed',
  errorMessage?: string,
): Promise<void> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !supabaseServiceKey) return

  const supabase = createClient(supabaseUrl, supabaseServiceKey)
  const { error } = await supabase.from('email_send_log').insert({
    message_id: null,
    template_name: templateName,
    recipient_email: recipient,
    status,
    error_message: errorMessage ?? null,
  })

  if (error) {
    console.error('Failed to write email_send_log row', {
      code: error.code,
      message: error.message,
      status,
    })
  }
}

export async function sendAndLogEmail(
  templateName: string,
  to: string,
  options: SendTemplateEmailOptions = {},
): Promise<SendTemplateEmailResult> {
  try {
    const result = await sendTemplateEmail(templateName, to, options)
    await logSend(templateName, to, result.sent ? 'sent' : 'suppressed')
    return result
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await logSend(templateName, to, 'failed', message.slice(0, 1000))
    throw error
  }
}
