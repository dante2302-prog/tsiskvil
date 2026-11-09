import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createEmailWebhookHandler } from 'npm:@lovable.dev/email-js@0.1.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

// Notification/reporting only — Lovable enforces suppression at send time.
async function recordOutcome(
  eventId: string,
  recipient: string,
  messageId: string,
  logStatus: 'bounced' | 'complained' | 'suppressed',
  suppressionReason: 'bounce' | 'complaint' | 'unsubscribe',
  description: string,
): Promise<void> {
  const email = recipient.toLowerCase()

  const { error: suppressionError } = await supabase
    .from('suppressed_emails')
    .upsert(
      { email, reason: suppressionReason, metadata: null },
      { onConflict: 'email' },
    )

  if (suppressionError) {
    console.error('suppressed_emails upsert failed', {
      event_id: eventId,
      code: suppressionError.code,
      message: suppressionError.message,
    })
    throw new Error('suppressed_emails upsert failed')
  }

  const { error: logError } = await supabase.from('email_send_log').insert({
    message_id: messageId,
    template_name: 'system',
    recipient_email: email,
    status: logStatus,
    error_message: description,
  })

  if (logError) {
    console.error('email_send_log insert failed', {
      event_id: eventId,
      code: logError.code,
      message: logError.message,
    })
    throw new Error('email_send_log insert failed')
  }
}

const handler = createEmailWebhookHandler({
  apiKey: Deno.env.get('LOVABLE_API_KEY')!,
  on: {
    'email.bounced': async (event) => {
      await recordOutcome(
        event.event_id,
        event.data.recipient,
        event.data.message_id,
        'bounced',
        'bounce',
        'Email bounced — recipient address rejected the message',
      )
    },
    'email.complaint': async (event) => {
      await recordOutcome(
        event.event_id,
        event.data.recipient,
        event.data.message_id,
        'complained',
        'complaint',
        'Recipient marked the email as spam',
      )
    },
    'email.unsubscribed': async (event) => {
      await recordOutcome(
        event.event_id,
        event.data.recipient,
        event.data.message_id,
        'suppressed',
        'unsubscribe',
        'Recipient unsubscribed from emails',
      )
    },
  },
})

Deno.serve(withSafeErrors('handle-email-events', (req) => handler(req)))
