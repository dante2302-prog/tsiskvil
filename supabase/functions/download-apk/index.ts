const ASSET_URL =
  'https://tsiskvil.lovable.app/__l5e/assets-v1/93193c80-1218-4f1e-aa80-4c4adb8a0397/TalentOS-Android.apk';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'GET') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders });
  }

  const upstream = await fetch(ASSET_URL, { redirect: 'follow' });
  if (!upstream.ok || !upstream.body) {
    return new Response('APK unavailable', { status: 502, headers: corsHeaders });
  }

  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/vnd.android.package-archive');
  headers.set('Content-Disposition', 'attachment; filename="TalentOS-Android.apk"');
  const len = upstream.headers.get('content-length');
  if (len) headers.set('Content-Length', len);
  headers.set('Cache-Control', 'public, max-age=3600');

  return new Response(upstream.body, { status: 200, headers });
});
