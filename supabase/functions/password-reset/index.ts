import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { z } from "https://esm.sh/zod@3.23.8";
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PasswordResetRequest {
  email: string;
}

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
    console.log("Password reset request for:", email);

    // Create Supabase client with service role key
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Try to load employee record (for name/phone), but don't require it.
    const { data: employee } = await supabase
      .from("employees")
      .select("user_id, full_name, phone")
      .eq("email", email)
      .maybeSingle();

    // Find auth user by email (fallback when employee record doesn't exist)
    const admin = (supabase.auth as any).admin;
    let authUser: any | null = null;

    if (admin?.getUserByEmail) {
      const { data } = await admin.getUserByEmail(email);
      authUser = data?.user ?? null;
    } else {
      const { data } = await admin.listUsers({ page: 1, perPage: 1000 });
      authUser =
        data?.users?.find((u: any) => (u.email ?? "").toLowerCase() === email) ?? null;
    }

    const userId = employee?.user_id ?? authUser?.id ?? null;

    if (!userId) {
      return genericResponse;
    }

    // Generate temporary password (high entropy)
    const tempPassword = `T${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}!`;

    const { error: updateError } = await admin.updateUserById(userId, {
      password: tempPassword,
    });

    if (updateError) {
      console.error("Error updating password:", updateError);
      throw updateError;
    }

    const fullName =
      employee?.full_name ?? authUser?.user_metadata?.full_name ?? "მომხმარებელო";

    // Send notification email (password is sent via SMS only — never via email)
    try {
      const notifyClient = createClient(supabaseUrl, supabaseServiceKey);
      const { error: emailErr } = await notifyClient.functions.invoke("send-transactional-email", {
        body: {
          templateName: "password-reset",
          recipientEmail: email,
          idempotencyKey: `pwreset-${userId}-${Date.now()}`,
          templateData: { fullName },
        },
      });
      if (emailErr) console.error("Password reset email enqueue failed:", emailErr);
    } catch (emailError) {
      console.error("Error sending password reset email:", emailError);
    }

    // Send SMS with temporary password if phone exists
    const phoneRaw = employee?.phone ?? authUser?.user_metadata?.phone ?? authUser?.phone;
    const phone = typeof phoneRaw === "string" ? phoneRaw.trim() : "";

    if (phone) {
      const twilioAccountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
      const twilioAuthToken = Deno.env.get("TWILIO_AUTH_TOKEN");
      const twilioPhoneNumber = Deno.env.get("TWILIO_PHONE_NUMBER");

      if (!twilioAccountSid || !twilioAuthToken || !twilioPhoneNumber) {
        console.error("Missing Twilio credentials");
      } else {
        const formatPhoneNumber = (value: string): string => {
          const cleaned = value.trim();
          return cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
        };

        const formattedTo = formatPhoneNumber(phone);
        const formattedFrom = formatPhoneNumber(twilioPhoneNumber);
        const message = `თქვენი დროებითი პაროლი: ${tempPassword}. გთხოვთ შეხვიდეთ სისტემაში და შეცვალოთ პაროლი.`;

        try {
          const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`;
          const twilioAuthHeader = "Basic " + btoa(`${twilioAccountSid}:${twilioAuthToken}`);

          const formData = new URLSearchParams();
          formData.append("To", formattedTo);
          formData.append("From", formattedFrom);
          formData.append("Body", message);

          const twilioResponse = await fetch(twilioUrl, {
            method: "POST",
            headers: {
              Authorization: twilioAuthHeader,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: formData.toString(),
          });

          const twilioData = await twilioResponse.json().catch(() => ({}));

          if (!twilioResponse.ok) {
            console.error("Twilio error:", twilioData);
          } else {
            console.log("SMS sent successfully:", twilioData.sid);
            try {
              await supabase.from("sms_logs").insert({
                recipient: formattedTo,
                message,
                twilio_sid: twilioData.sid,
                status: "sent",
                sent_at: new Date().toISOString(),
              });
            } catch (logError) {
              console.error("Failed to log SMS:", logError);
            }
          }
        } catch (smsError) {
          console.error("Error sending SMS:", smsError);
        }
      }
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
