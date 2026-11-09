import { withSafeErrors } from '../_shared/safeErrors.ts';
import { timingSafeEqual } from "../_shared/timingSafeEqual.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(withSafeErrors('signify-webhook', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Verify webhook security key from Authorization header
    const authHeader = req.headers.get('Authorization');
    const webhookKey = authHeader?.startsWith('Bearer ') ? authHeader.replace('Bearer ', '') : null;

    // Get stored webhook security key from integration_settings
    const { data: settings } = await supabaseAdmin
      .from('integration_settings')
      .select('settings')
      .eq('provider', 'signify')
      .maybeSingle();

    const storedKey = settings?.settings?.webhook_security_key;

    // If a security key is configured, verify it
    if (typeof storedKey !== "string" || !storedKey || !webhookKey || !await timingSafeEqual(storedKey, webhookKey)) {
      console.error('Signify webhook: Invalid security key');
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const body = await req.json();
    console.log('Signify webhook received:', { documentId: body.documentId, status: body.documentStatus });

    const { documentId, documentStatus, recipientId, recipientStatus, recipientEmail, recipientName, recipientRole } = body;

    if (!documentId) {
      return new Response(JSON.stringify({ error: 'Missing documentId' }), { status: 400, headers: corsHeaders });
    }

    // Log the webhook event in audit_logs
    await supabaseAdmin.from('audit_logs').insert({
      action_type: 'signify_webhook',
      resource_type: 'document',
      resource_id: String(documentId),
      status: 'completed',
      details: {
        document_id: documentId,
        document_status: documentStatus,
        recipient_id: recipientId,
        recipient_status: recipientStatus,
        recipient_email: recipientEmail,
        recipient_name: recipientName,
        recipient_role: recipientRole,
      },
    });

    // Update signify_signing_requests status based on recipient
    if (recipientId && (recipientStatus === 'SIGNED' || recipientStatus === 'FINISHED')) {
      // Update by signify_recipient_id
      const { error: updateError } = await supabaseAdmin
        .from('signify_signing_requests')
        .update({
          status: 'signed',
          signed_at: new Date().toISOString(),
        })
        .eq('signify_document_id', Number(documentId))
        .eq('signify_recipient_id', Number(recipientId));

      if (updateError) {
        console.error('Error updating signing request by recipient_id:', updateError);
      } else {
        console.log('Signify status updated:', { documentId, status: 'signed' });
      }
    }

    // If document is fully finished, mark all remaining pending requests as signed
    if (documentStatus === 'FINISHED') {
      const { error: bulkUpdateError } = await supabaseAdmin
        .from('signify_signing_requests')
        .update({
          status: 'signed',
          signed_at: new Date().toISOString(),
        })
        .eq('signify_document_id', Number(documentId))
        .eq('status', 'pending');

      if (bulkUpdateError) {
        console.error('Error bulk updating signing requests:', bulkUpdateError);
      } else {
        console.log(`Marked all pending requests for document ${documentId} as signed`);
      }

      // Also update the document record
      const { data: sigReqs } = await supabaseAdmin
        .from('signify_signing_requests')
        .select('document_id')
        .eq('signify_document_id', Number(documentId))
        .limit(1);

      if (sigReqs?.length) {
        await supabaseAdmin
          .from('documents')
          .update({ status: 'signed', updated_at: new Date().toISOString() })
          .eq('id', sigReqs[0].document_id);
      }
    }

    // If recipient rejected
    if (recipientStatus === 'REJECTED' && recipientId) {
      await supabaseAdmin
        .from('signify_signing_requests')
        .update({ status: 'rejected' })
        .eq('signify_document_id', Number(documentId))
        .eq('signify_recipient_id', Number(recipientId));
    }

    // Notify relevant users about the status change
    if (documentStatus === 'FINISHED' || documentStatus === 'REJECTED') {
      const statusText = documentStatus === 'FINISHED' ? 'ხელმოწერილია ✅' : 'უარყოფილია ❌';

      // Notify admins and HR managers
      const { data: adminUsers } = await supabaseAdmin
        .from('user_roles')
        .select('user_id')
        .in('role', ['admin', 'hr_manager']);

      if (adminUsers?.length) {
        const notifications = adminUsers.map(u => ({
          title: `Signify: დოკუმენტი ${statusText}`,
          message: `დოკუმენტი #${documentId} ${statusText}` +
            (recipientName ? ` (${recipientName})` : '') +
            (recipientEmail ? ` - ${recipientEmail}` : ''),
          type: 'general',
          target_audience: 'specific',
          user_id: u.user_id,
        }));

        await supabaseAdmin.from('notifications').insert(notifications);
      }
    }

    // Return 200 so Signify knows the webhook was processed
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    console.error('Signify webhook error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}));
