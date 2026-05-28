// Inbound webhook from jobs.talentos.ge
// Verifies HMAC-SHA256 and creates/updates candidates in TalentOS
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-signature, x-partner-slug",
};

async function hmacSha256Hex(secret: string, body: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let res = 0;
  for (let i = 0; i < a.length; i++) {
    res |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return res === 0;
}

function mapStatus(toStatus?: string): string {
  switch ((toStatus ?? "").toLowerCase()) {
    case "applied":
      return "new";
    case "screening":
      return "screening";
    case "interview":
      return "interview";
    case "offer":
      return "offer";
    case "hired":
      return "hired";
    case "rejected":
      return "rejected";
    default:
      return "new";
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const WEBHOOK_SECRET = Deno.env.get("TALENTOS_JOBS_WEBHOOK_SECRET");

  if (!WEBHOOK_SECRET) {
    return new Response(
      JSON.stringify({ error: "TALENTOS_JOBS_WEBHOOK_SECRET not configured" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE);

  // Read raw body for HMAC verification
  const rawBody = await req.text();
  const signatureHeader = req.headers.get("x-signature") ?? "";
  const expectedHex = await hmacSha256Hex(WEBHOOK_SECRET, rawBody);
  const expectedHeader = `sha256=${expectedHex}`;
  const signatureValid = timingSafeEqual(signatureHeader, expectedHeader);

  let payload: any = null;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    payload = { raw: rawBody };
  }

  // Always log the event
  const { data: eventRow } = await supabase
    .from("talentos_webhook_events")
    .insert({
      event_type: payload?.event ?? "unknown",
      external_application_id: payload?.data?.application_id ?? null,
      external_job_id: payload?.data?.external_job_id ?? null,
      payload,
      signature_valid: signatureValid,
      processed: false,
    })
    .select("id")
    .single();

  if (!signatureValid) {
    return new Response(
      JSON.stringify({ error: "Invalid signature" }),
      {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  try {
    const event: string = payload?.event ?? "";
    const data = payload?.data ?? {};
    const externalJobId: string | null = data.external_job_id ?? null;
    const externalAppId: string | null = data.application_id ?? null;
    const candidate = data.candidate ?? {};

    // Resolve local vacancy (if any)
    let vacancyId: string | null = null;
    if (externalJobId) {
      const { data: vac } = await supabase
        .from("job_vacancies")
        .select("id")
        .eq("external_talentos_id", externalJobId)
        .maybeSingle();
      vacancyId = vac?.id ?? null;
    }

    let candidateId: string | null = null;

    if (
      event === "application.created" ||
      event === "application.status_changed"
    ) {
      const fullName = candidate.full_name ?? candidate.name ?? "Unknown";
      const email = candidate.email ?? `${externalAppId}@unknown.local`;
      const matchScore = candidate.match_score ?? null;
      const newStatus = mapStatus(data.to_status ?? "applied");

      // Upsert by external_application_id
      if (externalAppId) {
        const { data: existing } = await supabase
          .from("candidates")
          .select("id")
          .eq("external_application_id", externalAppId)
          .maybeSingle();

        if (existing) {
          await supabase
            .from("candidates")
            .update({
              full_name: fullName,
              email,
              status: newStatus,
              external_match_score: matchScore,
              match_score: matchScore,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.id);
          candidateId = existing.id;
        } else {
          // Extract resume / cv URL (try common field names)
          const resumeUrl =
            candidate.resume_url ??
            candidate.cv_url ??
            candidate.resume ??
            data.resume_url ??
            data.cv_url ??
            null;

          const { data: inserted, error: insErr } = await supabase
            .from("candidates")
            .insert({
              full_name: fullName,
              email,
              phone: candidate.phone ?? null,
              photo_url: candidate.photo_url ?? candidate.avatar_url ?? null,
              cover_letter: candidate.cover_letter ?? data.cover_letter ?? null,
              resume_url: resumeUrl,
              status: newStatus,
              source: "jobs.talentos.ge",
              external_source: "jobs.talentos.ge",
              external_application_id: externalAppId,
              external_match_score: matchScore,
              match_score: matchScore,
              vacancy_id: vacancyId,
              applied_date: new Date().toISOString(),
            })
            .select("id")
            .single();

          if (insErr) throw new Error(`Candidate insert failed: ${insErr.message}`);
          candidateId = inserted.id;
        }
      }
    }

    // Mark event as processed
    if (eventRow?.id) {
      await supabase
        .from("talentos_webhook_events")
        .update({
          processed: true,
          vacancy_id: vacancyId,
          candidate_id: candidateId,
        })
        .eq("id", eventRow.id);
    }

    return new Response(
      JSON.stringify({ success: true, candidate_id: candidateId }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("talentos-jobs-webhook error:", msg);

    if (eventRow?.id) {
      await supabase
        .from("talentos_webhook_events")
        .update({ error_message: msg })
        .eq("id", eventRow.id);
    }

    // Return 200 anyway to prevent retry storms for non-recoverable errors
    return new Response(
      JSON.stringify({ success: false, error: msg }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
