import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SIGNIFY_BASE_URL = 'https://portal.signifyapp.com/integration-api/v2';

function respond(ok: boolean, payload: Record<string, unknown>): Response {
  return new Response(
    JSON.stringify({ ok, ...payload }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

async function getSignifyToken(clientId: string, clientSecret: string): Promise<string> {
  const authResponse = await fetch(`${SIGNIFY_BASE_URL}/authenticate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Language': 'ka' },
    body: JSON.stringify({ clientId, clientSecret }),
  });

  const authResult = await authResponse.json();
  if (authResult.status !== 'SUCCESS' || !authResult.accessToken) {
    throw new Error('Signify ავტორიზაცია ვერ მოხერხდა: ' + (authResult.statusMessage || 'არასწორი credentials'));
  }
  return authResult.accessToken;
}

function signifyHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
    'X-Language': 'ka',
  };
}

Deno.serve(withSafeErrors('signify-sign', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return respond(false, { error: 'Unauthorized' });
    }

    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) {
      return respond(false, { error: 'Unauthorized' });
    }

    const userId = user.id;

    // Check user role
    const { data: roles } = await supabaseUser
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);

    const isAuthorized = roles?.some(r => ['admin', 'hr_manager'].includes(r.role));
    if (!isAuthorized) {
      return respond(false, { error: 'არაავტორიზებული მოქმედება' });
    }

    // Read Signify credentials
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: settings } = await supabaseAdmin
      .from('integration_settings')
      .select('client_id, client_secret, is_active')
      .eq('provider', 'signify')
      .maybeSingle();

    const body = await req.json();
    const { action } = body;

    if (!settings?.client_id || !settings?.client_secret) {
      if (action === 'check-status') {
        return respond(true, { connected: false });
      }
      return respond(false, { error: 'Signify API credentials არ არის კონფიგურირებული.' });
    }

    if (!settings.is_active && action !== 'check-status') {
      return respond(false, { error: 'Signify ინტეგრაცია გათიშულია.' });
    }

    // Authenticate with Signify
    let signifyToken: string;
    try {
      signifyToken = await getSignifyToken(settings.client_id, settings.client_secret);
    } catch (e) {
      if (action === 'check-status') {
        return respond(true, { connected: false, error: (e as Error).message });
      }
      throw e;
    }

    const headers = signifyHeaders(signifyToken);

    // ─── check-status ───
    if (action === 'check-status') {
      return respond(true, { connected: true });
    }

    // ─── create-document ───
    if (action === 'create-document') {
      const { documentName, extension, fileBase64 } = body;
      if (!documentName || !fileBase64) {
        return respond(false, { error: 'documentName და fileBase64 სავალდებულოა' });
      }

      const res = await fetch(`${SIGNIFY_BASE_URL}/create-document`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ documentName, extension: extension || 'pdf', fileBase64 }),
      });
      const result = await res.json();

      console.log('create-document response:', JSON.stringify({ status: result.status, statusMessage: result.statusMessage, documentId: result.documentId }));

      if (result.status !== 'SUCCESS') {
        return respond(false, {
          error: 'დოკუმენტის შექმნა ვერ მოხერხდა: ' + (result.statusMessage || 'Unknown'),
          diagnostics: { signify_status: result.status, signify_message: result.statusMessage },
        });
      }

      return respond(true, { documentId: result.documentId });
    }

    // ─── set-document-details ───
    if (action === 'set-document-details') {
      const { documentId, recipients, workflowType } = body;
      if (!documentId || !recipients?.length) {
        return respond(false, { error: 'documentId და recipients სავალდებულოა' });
      }

      console.log('set-document-details request:', JSON.stringify({ documentId, workflowType: workflowType || 'PARALLEL', recipientsCount: recipients.length }));

      const res = await fetch(`${SIGNIFY_BASE_URL}/set-document-details`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          documentId,
          workflowType: workflowType || 'PARALLEL',
          recipients,
        }),
      });
      const result = await res.json();

      console.log('set-document-details response:', JSON.stringify(result));

      if (result.status !== 'SUCCESS') {
        return respond(false, {
          error: 'დეტალების დაყენება ვერ მოხერხდა: ' + (result.statusMessage || 'Unknown'),
          diagnostics: { signify_status: result.status, signify_message: result.statusMessage, details: result },
        });
      }

      // Log audit
      await supabaseUser.from('audit_logs').insert({
        user_id: userId,
        action_type: 'signify_send',
        resource_type: 'document',
        resource_id: String(documentId),
        status: 'success',
        details: {
          signify_document_id: documentId,
          recipients_count: recipients.length,
          workflow_type: workflowType || 'PARALLEL',
        },
      });

      return respond(true, {
        documentId: result.documentId,
        recipients: result.recipients,
        documentStatus: result.documentStatus,
      });
    }

    // ─── generate-document-link ───
    if (action === 'generate-document-link') {
      const { documentId, recipientId } = body;
      if (!documentId || !recipientId) {
        return respond(false, { error: 'documentId და recipientId სავალდებულოა' });
      }

      console.log('generate-document-link request:', JSON.stringify({ documentId, recipientId }));

      const res = await fetch(`${SIGNIFY_BASE_URL}/generate-document-link`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ documentId, recipientId }),
      });
      const result = await res.json();

      console.log('generate-document-link response:', JSON.stringify(result));

      if (result.status !== 'SUCCESS') {
        return respond(false, {
          error: 'ლინკის გენერაცია ვერ მოხერხდა: ' + (result.statusMessage || 'Unknown'),
          diagnostics: { signify_status: result.status, signify_message: result.statusMessage },
        });
      }

      return respond(true, { url: result.url });
    }

    // ─── get-documents-status ───
    if (action === 'get-documents-status') {
      const { documentIds } = body;
      if (!documentIds?.length) {
        return respond(false, { error: 'documentIds სავალდებულოა' });
      }

      const res = await fetch(`${SIGNIFY_BASE_URL}/get-documents-status`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ documentIds }),
      });
      const result = await res.json();

      if (result.status !== 'SUCCESS') {
        return respond(false, {
          error: 'სტატუსის მიღება ვერ მოხერხდა: ' + (result.statusMessage || 'Unknown'),
        });
      }

      return respond(true, { documents: result.documents });
    }

    // ─── download-document ───
    if (action === 'download-document') {
      const { documentId, originalDocumentId, originalFilePath } = body;
      if (!documentId) {
        return respond(false, { error: 'documentId სავალდებულოა' });
      }

      const res = await fetch(`${SIGNIFY_BASE_URL}/download-document`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ documentId }),
      });
      const result = await res.json();

      if (result.status !== 'SUCCESS' || !result.documents?.length) {
        return respond(false, {
          error: 'გადმოწერა ვერ მოხერხდა: ' + (result.statusMessage || 'Unknown'),
        });
      }

      const signedDoc = result.documents[0];
      const fileBase64 = signedDoc.base64;
      const fileName = signedDoc.fileName || 'signed-document.pdf';

      // Convert base64 to Uint8Array and upload to storage
      const binaryStr = atob(fileBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      // Determine storage path for signed version
      const ext = fileName.split('.').pop() || 'pdf';
      const basePath = originalFilePath
        ? originalFilePath.replace(/\.[^.]+$/, '')
        : `signed/${documentId}`;
      const signedPath = `${basePath}_signed.${ext}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from('documents')
        .upload(signedPath, bytes, {
          contentType: ext === 'pdf' ? 'application/pdf' : 'application/octet-stream',
          upsert: true,
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        return respond(true, {
          fileName,
          fileBase64,
          storagePath: null,
          uploadError: uploadError.message,
        });
      }

      // Update original document record if we have the ID
      if (originalDocumentId) {
        await supabaseAdmin
          .from('documents')
          .update({
            status: 'signed',
            updated_at: new Date().toISOString(),
          })
          .eq('id', originalDocumentId);
      }

      // Audit log
      await supabaseUser.from('audit_logs').insert({
        user_id: userId,
        action_type: 'signify_download_signed',
        resource_type: 'document',
        resource_id: String(documentId),
        status: 'success',
        details: {
          signify_document_id: documentId,
          storage_path: signedPath,
          original_document_id: originalDocumentId,
        },
      });

      return respond(true, {
        fileName,
        storagePath: signedPath,
        fileBase64,
      });
    }

    return respond(false, { error: 'Unknown action' });

  } catch (error: unknown) {
    console.error('Signify error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return respond(false, { error: errorMessage });
  }
}));
