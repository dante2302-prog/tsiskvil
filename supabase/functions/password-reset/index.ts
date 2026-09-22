import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { z } from "https://esm.sh/zod@3.23.8";
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";
import { sendAndLogEmail } from "../_shared/send-and-log-email.ts";

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEFAULT_LOGIN_URL = "https://talentos.space/auth";

// Generate a strong temporary password: 3 random word-like chunks + digits + symbol
const generateTempPassword = (): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const rand = (set: string, n: number) =>
    Array.from(crypto.getRandomValues(new Uint32Array(n)))
      .map((v) => set[v % set.length])
      .join("");
  return `${rand(chars, 4)}-${rand(chars, 4)}-${rand(digits, 4)}!`;
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Rate limiting - very strict for password reset (3 requests per 5 minutes)
  const clientIP = getClientIP(req);
  const rateLimitResult = checkRateLimit(`password-reset:${clientIP}`, RATE_LIMITS.VERY_STRICT);

  if (!rateLimitResult.allowed) {
    console.log(`Rate limit exceeded for IP: ${clientIP}`);
    return rateLimitResponse(rateLimitResult, corsHeaders);
  }

  try {
    const body = await req.json().catch(() => ({}));

    const parsed = z
      .object({
        email: z.string().trim().email().max(255),
        loginUrl: z.string().trim().url().max(500).optional(),
      })
      .safeParse(body);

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
    const loginUrl = parsed.data.loginUrl ?? DEFAULT_LOGIN_URL;
    console.log("Password reset request for:", email);

    // Create Supabase client with service role key
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Load employee record for the display name (optional)
    const { data: employee } = await supabase
      .from("employees")
      .select("full_name")
      .eq("email", email)
      .maybeSingle();

    const admin = supabase.auth.admin;

    // Resolve the auth user via a recovery link generation (fails for unknown
    // emails, which we mask behind the generic response).
    const { data: linkData, error: linkError } = await admin.generateLink({
      type: "recovery",
      email,
    });

    if (linkError || !linkData?.user?.id) {
      console.log("Unknown user or link error:", linkError?.message);
      return genericResponse;
    }

    // Set a new temporary password directly on the account
    const tempPassword = generateTempPassword();
    const { error: updateError } = await admin.updateUserById(linkData.user.id, {
      password: tempPassword,
    });

    if (updateError) {
      console.error("Failed to set temporary password:", updateError.message);
      return genericResponse;
    }

    const fullName = employee?.full_name ?? "მომხმარებელო";

    try {
      await sendAndLogEmail("password-reset", email, {
        templateData: {
          fullName,
          email,
          password: tempPassword,
          loginUrl,
        },
        idempotencyKey: `pwreset-${linkData.user.id}-${Date.now()}`,
      });
      console.log("Recovery email sent to:", email);
    } catch (emailError) {
      console.error("Error sending password reset email:", emailError);
    }

    return genericResponse;

  } catch (error: any) {
    console.error("Error in password-reset function:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
