import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const bin = atob(body);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

function b64url(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function getAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/drive',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now,
  }));
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key.replace(/\\n/g, '\n')),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuf = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${header}.${claim}`),
  );
  const jwt = `${header}.${claim}.${b64url(new Uint8Array(sigBuf))}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Google auth failed [${res.status}]: ${body}`);
  return JSON.parse(body).access_token as string;
}

async function driveFetch(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`https://www.googleapis.com/drive/v3${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Drive error [${res.status}]: ${text}`);
  return text ? JSON.parse(text) : {};
}

async function ensureFolder(token: string, name: string, parentId: string): Promise<string> {
  const safe = name.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `name='${safe}' and mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`,
  );
  const found = await driveFetch(token, `/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`);
  if (found.files?.length) return found.files[0].id;
  const created = await driveFetch(token, '/files?supportsAllDrives=true&fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] }),
  });
  return created.id;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'ავტორიზაცია საჭიროა' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await admin.auth.getClaims(token);
    const userId = claimsData?.claims?.sub as string | undefined;
    if (claimsError || !userId) {
      return new Response(JSON.stringify({ error: 'ავტორიზაცია ვერ დადასტურდა' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: roles } = await admin.from('user_roles').select('role').eq('user_id', userId);
    const allowed = (roles || []).some((r: any) => r.role === 'admin' || r.role === 'hr_manager');
    if (!allowed) {
      return new Response(JSON.stringify({ error: 'უფლება არ გაქვთ' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: settingsRow } = await admin
      .from('integration_settings')
      .select('settings, is_active')
      .eq('provider', 'google_drive')
      .maybeSingle();

    const settings = (settingsRow?.settings || {}) as Record<string, any>;
    if (!settings.client_email || !settings.private_key) {
      return new Response(JSON.stringify({ error: 'Google Drive არ არის კონფიგურირებული' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const rootFolderId: string = settings.root_folder_id;
    if (!rootFolderId) {
      return new Response(JSON.stringify({ error: 'მიუთითეთ ძირითადი საქაღალდის ID' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'test';
    const accessToken = await getAccessToken({
      client_email: settings.client_email,
      private_key: settings.private_key,
    });

    if (action === 'test') {
      const folder = await driveFetch(
        accessToken,
        `/files/${rootFolderId}?fields=id,name,mimeType&supportsAllDrives=true`,
      );
      return new Response(JSON.stringify({ success: true, folder }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'upload') {
      const { employeeName, fileName, mimeType, contentBase64, subFolder } = body;
      if (!employeeName || !fileName || !contentBase64) {
        return new Response(JSON.stringify({ error: 'არასრული მონაცემები' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      let parentId = await ensureFolder(accessToken, String(employeeName), rootFolderId);
      if (subFolder) parentId = await ensureFolder(accessToken, String(subFolder), parentId);

      const bin = atob(contentBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

      const boundary = `bnd${crypto.randomUUID()}`;
      const meta = JSON.stringify({ name: fileName, parents: [parentId] });
      const pre = new TextEncoder().encode(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mimeType || 'application/octet-stream'}\r\nContent-Transfer-Encoding: base64\r\n\r\n`,
      );
      const post = new TextEncoder().encode(`\r\n--${boundary}--`);
      const b64 = new TextEncoder().encode(contentBase64);
      const payload = new Uint8Array(pre.length + b64.length + post.length);
      payload.set(pre); payload.set(b64, pre.length); payload.set(post, pre.length + b64.length);

      const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: payload,
        },
      );
      const text = await res.text();
      if (!res.ok) {
        console.error(`Drive upload failed [${res.status}]: ${text}`);
        return new Response(JSON.stringify({ error: 'ატვირთვა ვერ მოხერხდა', details: text }), {
          status: res.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true, file: JSON.parse(text) }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'უცნობი მოქმედება' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: any) {
    console.error('google-drive error:', e?.message);
    return new Response(JSON.stringify({ error: e?.message || 'შეცდომა' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
