import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { checkRateLimit, rateLimitResponse } from "../_shared/rate-limiter.ts";
import { sendAndLogEmail } from "../_shared/send-and-log-email.ts";
import { inquirySchema } from "./security.ts";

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
    const parsed = inquirySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "მონაცემები არასწორია" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    const { company_name, contact_person, email, phone, employee_count, message } = parsed.data;
    const notifyEmail = Deno.env.get("ENTERPRISE_NOTIFY_EMAIL");
    if (!notifyEmail) throw new Error("Recipient unavailable");
    await sendAndLogEmail("enterprise-inquiry", notifyEmail, {
        templateData: {
          companyName: company_name,
          contactPerson: contact_person,
          email,
          phone,
          employeeCount: employee_count,
          message,
        },
        idempotencyKey: `enterprise-${email}-${Date.now()}`,
        replyTo: email,
      });

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: unknown) {
    console.error("Enterprise inquiry failed");
    return new Response(
      JSON.stringify({ error: "მოთხოვნის დამუშავება ვერ მოხერხდა" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
