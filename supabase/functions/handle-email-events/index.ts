import { createEmailWebhookHandler } from 'npm:@lovable.dev/email-js@0.1.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

// Records a delivery outcome in the app's own email audit trail.
// Suppression itself is handled by Lovable — this is notification/reporting only.
// Redeliveries are deduped on the event id stored alongside the row.
async function recordOutcome(
  eventId: string,
  recipient: string,
  status: 'bounced' | 'complained' | 'suppressed',
  templateName: string,
): Promise<void> {
  const marker = `event_id:${eventId}`

  const { data: existing, error: lookupError } = await supabase
    .from('email_send_log')
    .select('id')
    .eq('error_message', marker)
    .maybeSingle()

  if (lookupError) {
    throw new Error(`email_send_log lookup failed: ${lookupError.message}`)
  }
  if (existing) return

  const { error: insertError } = await supabase.from('email_send_log').insert({
    message_id: null,
    template_name: templateName,
    recipient_email: recipient,
    status,
    error_message: marker,
  })

  if (insertError) {
    throw new Error(`email_send_log insert failed: ${insertError.message}`)
  }
}

const handler = createEmailWebhookHandler({
  apiKey: Deno.env.get('LOVABLE_API_KEY')!,
  on: {
    'email.bounced': async (event) => {
      await recordOutcome(
        event.event_id,
        event.data.recipient,
        'bounced',
        event.data.template_name ?? 'system',
      )
      console.log('Email bounced recorded', { event_id: event.event_id })
    },
    'email.complaint': async (event) => {
      await recordOutcome(
        event.event_id,
        event.data.recipient,
        'complained',
        event.data.template_name ?? 'system',
      )
      console.log('Email complaint recorded', { event_id: event.event_id })
    },
    'email.unsubscribed': async (event) => {
      await recordOutcome(
        event.event_id,
        event.data.recipient,
        'suppressed',
        event.data.template_name ?? 'system',
      )
      console.log('Email unsubscribe recorded', { event_id: event.event_id })
    },
  },
})

Deno.serve((req) => handler(req))
