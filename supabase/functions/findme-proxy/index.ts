import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '../_shared/rate-limiter.ts'

const BASE = 'https://findme.ge/api/v1/partner'
const allCors = { ...corsHeaders, 'Access-Control-Allow-Headers': `${corsHeaders['Access-Control-Allow-Headers']}, x-findme-token` }

const ALLOWED: Array<[string, RegExp]> = [
  ['GET', /^terms$/],
  ['POST', /^auth\/(register|verify-email|login)$/],
  ['GET', /^specialists$/],
  ['GET', /^specialists\/[A-Za-z0-9_-]{1,64}$/],
  ['GET', /^specialists\/[A-Za-z0-9_-]{1,64}\/slots$/],
  ['POST', /^checkout$/],
  ['GET', /^bookings$/],
  ['GET', /^bookings\/[A-Za-z0-9_-]{1,64}$/],
]

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...allCors, 'Content-Type': 'application/json' } })

Deno.serve(withSafeErrors('findme-proxy', async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: allCors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401)
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data, error } = await sb.auth.getClaims(authHeader.replace('Bearer ', ''))
  if (error || !data?.claims) return json({ error: 'Unauthorized' }, 401)

  const rate = await checkRateLimit(`findme:${data.claims.sub}`, RATE_LIMITS.RELAXED)
  if (!rate.allowed) return rateLimitResponse(rate, allCors)

  let body: { method?: string; path?: string; query?: Record<string, string>; payload?: unknown }
  try { body = await req.json() } catch { return json({ error: 'bad_request' }, 400) }
  const method = String(body.method ?? 'GET').toUpperCase()
  const path = String(body.path ?? '').replace(/^\/+/, '')
  if (!ALLOWED.some(([m, re]) => m === method && re.test(path))) return json({ error: 'path_not_allowed' }, 400)

  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(body.query ?? {})) {
    if (['language', 'from', 'to'].includes(k) && typeof v === 'string' && v.length < 64) qs.set(k, v)
  }

  const headers: Record<string, string> = {
    'X-Partner-Id': Deno.env.get('FINDME_PARTNER_ID') ?? '',
    'X-Partner-Key': Deno.env.get('FINDME_PARTNER_KEY') ?? '',
    'Content-Type': 'application/json',
  }
  const userToken = req.headers.get('x-findme-token')
  if (userToken && userToken.length < 4096) headers.Authorization = `Bearer ${userToken}`

  try {
    const upstream = await fetch(`${BASE}/${path}${qs.size ? `?${qs}` : ''}`, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify(body.payload ?? {}) : undefined,
    })
    const text = await upstream.text()
    let parsed: unknown
    try { parsed = JSON.parse(text) } catch { parsed = { raw: text.slice(0, 500) } }
    // Always 200 so the client can read the FindMe status
    return json({ status: upstream.status, data: parsed })
  } catch (e) {
    console.error('findme-proxy upstream failed', e instanceof Error ? e.message : e)
    return json({ status: 503, data: null })
  }
}))
