import { withSafeErrors } from '../_shared/safeErrors.ts';
// Publishes a vacancy to jobs.talentos.ge via /ingest-job
// Authenticated: requires admin or hr_manager role
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TALENTOS_BASE_URL =
  "https://wzgthydheqcozteahmoh.supabase.co/functions/v1";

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

function mapEmploymentType(t?: string | null): string {
  switch ((t ?? "").toLowerCase()) {
    case "full_time":
    case "full-time":
      return "full-time";
    case "part_time":
    case "part-time":
      return "part-time";
    case "contract":
      return "contract";
    case "internship":
      return "internship";
    default:
      return "full-time";
  }
}

function mapSeniority(level?: string | null): string {
  switch ((level ?? "").toLowerCase()) {
    case "junior":
    case "entry":
      return "junior";
    case "mid":
    case "middle":
      return "mid";
    case "senior":
      return "senior";
    case "lead":
    case "principal":
      return "lead";
    default:
      return "mid";
  }
}

function parseSkills(input: unknown): Array<{ name: string; level: number }> {
  if (!input) return [];
  // Support array of strings or array of { name, level }
  if (Array.isArray(input)) {
    return input
      .map((s) => {
        if (typeof s === "string") return { name: s, level: 3 };
        if (s && typeof s === "object" && "name" in s) {
          return {
            name: String((s as any).name),
            level: Number((s as any).level ?? 3),
          };
        }
        return null;
      })
      .filter(Boolean) as Array<{ name: string; level: number }>;
  }
  if (typeof input === "string") {
    return input
      .split(/[,\n;]/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((name) => ({ name, level: 3 }));
  }
  return [];
}

Deno.serve(withSafeErrors('talentos-jobs-publish', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const PARTNER_SLUG = Deno.env.get("TALENTOS_JOBS_PARTNER_SLUG");
    const WEBHOOK_SECRET = Deno.env.get("TALENTOS_JOBS_WEBHOOK_SECRET");

    if (!PARTNER_SLUG || !WEBHOOK_SECRET) {
      return new Response(
        JSON.stringify({
          error:
            "TALENTOS_JOBS_PARTNER_SLUG and TALENTOS_JOBS_WEBHOOK_SECRET must be configured",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Auth: validate caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUser = createClient(
      SUPABASE_URL,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData } = await supabaseUser.auth.getUser();
    const user = userData.user;
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE);

    // Role check
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    const allowed = (roles ?? []).some((r: any) =>
      ["admin", "hr_manager"].includes(r.role),
    );
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const { vacancy_id, action } = body as {
      vacancy_id?: string;
      action?: "publish" | "delete" | "recreate";
    };

    if (!vacancy_id) {
      return new Response(JSON.stringify({ error: "vacancy_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load vacancy with department for company context
    const { data: vacancy, error: vErr } = await supabase
      .from("job_vacancies")
      .select("*, department:departments(name)")
      .eq("id", vacancy_id)
      .maybeSingle();

    if (vErr || !vacancy) {
      return new Response(
        JSON.stringify({ error: "Vacancy not found", details: vErr?.message }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Get company name from companies table (single-tenant — first row)
    const { data: companyRow } = await supabase
      .from("companies")
      .select("company_name")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    const companyName = companyRow?.company_name ?? "TalentOS";
    const shouldRecreate = action === "recreate";
    const externalId = shouldRecreate
      ? `talentos-vac-${vacancy.id}-${Date.now()}`
      : (vacancy.external_talentos_id ?? `talentos-vac-${vacancy.id}`);
    const webhookUrl = `${SUPABASE_URL}/functions/v1/talentos-jobs-webhook`;

    const payload = {
      external_id: externalId,
      title: vacancy.title,
      description: vacancy.description ?? "",
      location: vacancy.location ?? null,
      remote: vacancy.is_remote ?? false,
      employment_type: mapEmploymentType(vacancy.employment_type),
      seniority: mapSeniority(vacancy.experience_level),
      salary_min: vacancy.salary_min ?? null,
      salary_max: vacancy.salary_max ?? null,
      min_years_experience: vacancy.min_years_experience ?? null,
      required_skills: parseSkills(
        vacancy.required_skills ?? vacancy.requirements,
      ),
      nice_to_have_skills: parseSkills(vacancy.nice_to_have_skills),
      status: vacancy.status === "open" ? "open" : "closed",
      webhook_url: webhookUrl,
      callback_url: webhookUrl,
      application_webhook_url: webhookUrl,
      partner_slug: PARTNER_SLUG,
      company: {
        name: companyName,
      },
    };

    const bodyStr = JSON.stringify(payload);
    const sig = await hmacSha256Hex(WEBHOOK_SECRET, bodyStr);

    const response = await fetch(`${TALENTOS_BASE_URL}/ingest-job`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Partner-Slug": PARTNER_SLUG,
        "X-Signature": `sha256=${sig}`,
      },
      body: bodyStr,
    });

    const responseText = await response.text();
    let responseJson: unknown = null;
    try {
      responseJson = JSON.parse(responseText);
    } catch {
      responseJson = { raw: responseText };
    }

    if (!response.ok) {
      await supabase
        .from("job_vacancies")
        .update({
          talentos_sync_status: "error",
          talentos_sync_error: `HTTP ${response.status}: ${responseText.slice(0, 500)}`,
        })
        .eq("id", vacancy_id);

      return new Response(
        JSON.stringify({
          success: false,
          upstream_status: response.status,
          error: typeof responseJson === "object" && responseJson && "error" in (responseJson as any)
            ? (responseJson as any).error
            : responseText.slice(0, 500),
          hint: response.status === 403
            ? "jobs.talentos.ge-მ უარყო ხელმოწერა (403). secret არ ემთხვევა ან partner_slug არასწორია. დაუკავშირდით partners@talentos.ge."
            : `jobs.talentos.ge დააბრუნა HTTP ${response.status}`,
          details: responseJson,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    await supabase
      .from("job_vacancies")
      .update({
        external_talentos_id: externalId,
        talentos_sync_status: "synced",
        talentos_synced_at: new Date().toISOString(),
        talentos_sync_error: null,
      })
      .eq("id", vacancy_id);

    return new Response(
      JSON.stringify({
        success: true,
        external_id: externalId,
        response: responseJson,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("talentos-jobs-publish error:", msg);
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
