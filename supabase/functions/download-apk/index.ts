import { withSafeErrors } from '../_shared/safeErrors.ts';
import { checkRateLimit, getClientIP, rateLimitResponse } from '../_shared/rate-limiter.ts';
import { APK_RATE_LIMIT } from '../_shared/publicReadLimits.ts';

const ASSET_URL =
  'https://tsiskvil.lovable.app/__l5e/assets-v1/31bc52ff-437f-40f1-90b7-3d49b555970f/TalentOS-Android.apk';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

Deno.serve(withSafeErrors('download-apk', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'GET') {
    return new Response('Method not allowed', { status: 405, headers: corsHeaders });
  }

  const limit = await checkRateLimit(`download-apk:${getClientIP(req)}`, APK_RATE_LIMIT);
  if (!limit.allowed) return rateLimitResponse(limit, corsHeaders);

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
}));
