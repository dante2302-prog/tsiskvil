import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { passwordResetRequestSchema } from "./validation.ts";
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { recoveryRedirect } from "./security.ts";

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Rate limiting - very strict for password reset (3 requests per 5 minutes)
  const clientIP = getClientIP(req);
  const rateLimitResult = await checkRateLimit(`password-reset:${clientIP}`, RATE_LIMITS.VERY_STRICT);

  if (!rateLimitResult.allowed) {
    console.log(`Rate limit exceeded for IP: ${clientIP}`);
    return rateLimitResponse(rateLimitResult, corsHeaders);
  }

  try {
    const body = await req.json().catch(() => ({}));

    const parsed = passwordResetRequestSchema.safeParse(body);

    // Always return a generic response to avoid user enumeration
    const genericResponse = new Response(
      JSON.stringify({
        success: true,
        message: "თუ ეს მეილი რეგისტრირებულია, პაროლის აღდგენის ინსტრუქცია გამოიგზავნება",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );

    if (!parsed.success) {
      return genericResponse;
    }

    const email = parsed.data.email.toLowerCase();

    // Per-email limit (3 per 15 min), keyed by SHA-256 so raw emails never reach the limiter table.
    // Exceeding it returns the same generic response to avoid account enumeration.
    const emailHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email))))
      .map((b) => b.toString(16).padStart(2, '0')).join('');
    const emailLimit = await checkRateLimit(`password-reset-email:${emailHash}`, { maxRequests: 3, windowMs: 15 * 60 * 1000 });
    if (!emailLimit.allowed) {
      return genericResponse;
    }
    const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      auth: { persistSession: false },
    });

    // Auth sends only a recovery link; requesting reset never changes a password.
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: recoveryRedirect(parsed.data.loginUrl),
    });

    return genericResponse;

  } catch (error: any) {
    console.error("Password reset failed");
    return new Response(
      JSON.stringify({
        success: false,
        error: "მოთხოვნის დამუშავება ვერ მოხერხდა",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(withSafeErrors('password-reset', handler));
