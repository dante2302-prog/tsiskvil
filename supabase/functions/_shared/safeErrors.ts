const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

export const GENERIC_ERROR = 'მოთხოვნა ვერ შესრულდა. სცადეთ მოგვიანებით.';
type Handler = (req: Request) => Response | Promise<Response>;
type Logger = (label: string, detail: unknown) => void;

// At the response boundary, never trust an exception or a provider's error text.
export function sanitizeErrorPayload(value: unknown, failed = false): unknown {
  if (Array.isArray(value)) return value.map(item => sanitizeErrorPayload(item, failed));
  if (!value || typeof value !== 'object') return failed ? { error: GENERIC_ERROR } : value;
  const input = value as Record<string, unknown>;
  if (failed || input.error || input.success === false || input.ok === false || input.isError === true) {
    // Stable codes are allowed for existing client control flow; text/details are not.
    return {
      ...(typeof input.success === 'boolean' ? { success: input.success } : {}),
      ...(typeof input.ok === 'boolean' ? { ok: input.ok } : {}),
      ...(typeof input.connected === 'boolean' ? { connected: input.connected } : {}),
      ...(typeof input.code === 'string' && /^[a-zA-Z0-9_]{1,64}$/.test(input.code) ? { code: input.code } : {}),
      error: GENERIC_ERROR,
    };
  }
  return Object.fromEntries(Object.entries(input).map(([key, item]) => [key,
    /error|diagnostic/i.test(key) && item ? GENERIC_ERROR : sanitizeErrorPayload(item)]));
}

export function withSafeErrors(name: string, handler: Handler, log: Logger = console.error): Handler {
  return async req => {
    try {
      const response = await handler(req);
      if (req.method === 'OPTIONS' || response.status === 204 || response.status === 304) return response;
      const json = response.headers.get('Content-Type')?.includes('json');
      if (!json && response.status < 400) return response; // Do not buffer successful streams/files.
      const original = json ? await response.clone().json() : await response.clone().text();
      const safe = sanitizeErrorPayload(original, response.status >= 400);
      if (JSON.stringify(safe) === JSON.stringify(original)) return response;
      log(`${name}: response error details`, original);
      const headers = new Headers(response.headers);
      headers.delete('Content-Length');
      headers.set('Content-Type', 'application/json');
      return new Response(JSON.stringify(safe), { status: response.status, headers });
    } catch (error) {
      log(`${name}: unhandled failure`, error);
      return new Response(JSON.stringify({ error: GENERIC_ERROR }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  };
}