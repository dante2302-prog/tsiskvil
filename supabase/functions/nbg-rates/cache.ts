export const CACHE_TTL_MS = 10 * 60 * 1000;
type RatesResponse = { status: number; body: string };

// Each isolate caches only successful JSON; errors never poison the cache.
export function createRatesCache(load: () => Promise<RatesResponse>, now = Date.now) {
  let cached: { value: RatesResponse; expiresAt: number } | undefined;
  let pending: Promise<RatesResponse> | undefined;
  return async (): Promise<RatesResponse> => {
    if (cached && now() < cached.expiresAt) return cached.value;
    if (pending) return pending;
    pending = load().then(value => {
      if (value.status >= 200 && value.status < 300) {
        try {
          JSON.parse(value.body);
          cached = { value, expiresAt: now() + CACHE_TTL_MS };
        } catch { /* Do not cache invalid upstream JSON. */ }
      }
      return value;
    }).finally(() => { pending = undefined; });
    return pending;
  };
}