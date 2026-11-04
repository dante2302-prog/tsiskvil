// Atomic service-only database rate limiter. Unavailable storage fails closed.

export interface RateLimitConfig {
  maxRequests: number;  // Maximum requests allowed
  windowMs: number;     // Time window in milliseconds
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
}

/**
 * Check if a request should be rate limited
 * @param key - Unique identifier (e.g., IP address, user ID, or combination)
 * @param config - Rate limit configuration
 * @returns RateLimitResult with allowed status and remaining requests
 */
export async function checkRateLimit(
  key: string,
  config: RateLimitConfig = { maxRequests: 10, windowMs: 60000 }
): Promise<RateLimitResult> {
  const denied = { allowed: false, remaining: 0, resetTime: Date.now() + config.windowMs };
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !secret) return denied;
    const response = await fetch(`${url}/rest/v1/rpc/check_rate_limit`, {
      method: "POST",
      headers: { apikey: secret, Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_key: key, p_max: config.maxRequests, p_window_seconds: Math.ceil(config.windowMs / 1000) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return denied;
    const result = await response.json();
    if (typeof result.allowed !== "boolean" || !Number.isFinite(result.remaining) || !Number.isFinite(result.resetTime)) return denied;
    return result;
  } catch {
    return denied;
  }
}

/**
 * Get client IP from request headers
 */
export function getClientIP(req: Request): string {
  // Trusted ingress must overwrite CF headers and append its trusted XFF hop.
  const forwarded = req.headers.get("x-forwarded-for")?.split(",").map(value => value.trim()).filter(Boolean);
  return req.headers.get("cf-connecting-ip")?.trim() || forwarded?.at(-1) || "unknown";
}

/**
 * Create rate limit response headers
 */
export function getRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    "X-RateLimit-Remaining": result.remaining.toString(),
    "X-RateLimit-Reset": Math.ceil(result.resetTime / 1000).toString(),
  };
}

/**
 * Create a 429 Too Many Requests response
 */
export function rateLimitResponse(
  result: RateLimitResult,
  corsHeaders: Record<string, string> = {}
): Response {
  const retryAfter = Math.max(1, Math.ceil((result.resetTime - Date.now()) / 1000));
  
  return new Response(
    JSON.stringify({
      error: "Too many requests",
      message: "თქვენ გადააჭარბეთ მოთხოვნების ლიმიტს. გთხოვთ სცადოთ მოგვიანებით.",
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": retryAfter.toString(),
        ...getRateLimitHeaders(result),
        ...corsHeaders,
      },
    }
  );
}

// Predefined rate limit configurations
export const RATE_LIMITS = {
  // Strict: For sensitive operations like login, password reset
  STRICT: { maxRequests: 5, windowMs: 60000 },      // 5 requests per minute
  
  // Standard: For regular API calls
  STANDARD: { maxRequests: 30, windowMs: 60000 },   // 30 requests per minute
  
  // Relaxed: For read-only operations
  RELAXED: { maxRequests: 100, windowMs: 60000 },   // 100 requests per minute
  
  // Very strict: For password reset, SMS sending
  VERY_STRICT: { maxRequests: 3, windowMs: 300000 }, // 3 requests per 5 minutes
};
