import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { checkRateLimit, getClientIP, rateLimitResponse } from "../_shared/rate-limiter.ts";
import { sendAndLogEmail } from "../_shared/send-and-log-email.ts";
import { inquirySchema } from "./security.ts";

serve(withSafeErrors('enterprise-inquiry-notify', async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") return new Response(JSON.stringify({ error: "მოთხოვნა დაუშვებელია" }), {
    status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
  const ip = getClientIP(req);
  const rateLimitResult = await checkRateLimit(`enterprise:${ip}`, { maxRequests: 5, windowMs: 60000 });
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
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw new Error("Storage unavailable");
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: inquiry, error: insertError } = await admin.from("enterprise_inquiries")
      .insert({ ...parsed.data, employee_count: String(employee_count) }).select("id").single();
    if (insertError || !inquiry) throw new Error("Insert failed");
    // An email failure must not report a saved inquiry as failed and cause duplicate retries.
    const notifyEmail = Deno.env.get("ENTERPRISE_NOTIFY_EMAIL");
    let notificationSent = false;
    if (notifyEmail) {
      try {
        const sent = await sendAndLogEmail("enterprise-inquiry", notifyEmail, {
        templateData: {
          companyName: company_name,
          contactPerson: contact_person,
          email,
          phone,
          employeeCount: employee_count,
          message,
        },
        idempotencyKey: `enterprise-${inquiry.id}`,
        replyTo: email,
      });
        notificationSent = sent.sent;
      } catch {
        console.error("Enterprise inquiry notification unavailable");
      }
    }

    return new Response(
      JSON.stringify({ success: true, notificationSent }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: unknown) {
    console.error("Enterprise inquiry failed");
    return new Response(
      JSON.stringify({ error: "მოთხოვნის დამუშავება ვერ მოხერხდა" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
}));
