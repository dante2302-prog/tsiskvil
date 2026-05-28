import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit, rateLimitResponse } from "../_shared/rate-limiter.ts";

const NOTIFY_EMAIL = "dante2302@gmail.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const ip = req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown";
  const rateLimitResult = checkRateLimit(`enterprise:${ip}`, { maxRequests: 5, windowMs: 60000 });
  if (!rateLimitResult.allowed) {
    return rateLimitResponse(rateLimitResult, corsHeaders);
  }

  try {
    const { company_name, contact_person, email, phone, employee_count, message } = await req.json();

    if (!company_name || !contact_person || !email || !employee_count) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { error: emailErr } = await supabase.functions.invoke("send-transactional-email", {
      body: {
        templateName: "enterprise-inquiry",
        recipientEmail: NOTIFY_EMAIL,
        idempotencyKey: `enterprise-${email}-${Date.now()}`,
        templateData: {
          companyName: company_name,
          contactPerson: contact_person,
          email,
          phone,
          employeeCount: employee_count,
          message,
        },
      },
    });

    if (emailErr) {
      console.error("Enterprise inquiry email enqueue failed:", emailErr);
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: unknown) {
    console.error("Error processing enterprise inquiry:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
