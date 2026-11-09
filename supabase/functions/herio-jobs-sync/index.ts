import { withSafeErrors } from '../_shared/safeErrors.ts';
// Herio jobs sync edge function
// Actions: list (pull from Herio), push (create job on Herio), cancel
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { decryptPassword } from "../_shared/herio-crypto.ts";
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const HERIO_BASE = "https://app-herio-mobile-api-easteur-dev.azurewebsites.net";

interface HerioCreds {
  email: string;
  password_encrypted: string;
  password_iv: string;
  herio_user_id: string | null;
  token: string | null;
  token_expires_at: string | null;
}

async function herioLogin(email: string, password: string) {
  const res = await fetch(`${HERIO_BASE}/User/logIn`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Herio login failed [${res.status}]: ${text.slice(0, 200)}`);
  try { return JSON.parse(text); } catch { return {}; }
}

async function getValidToken(admin: any, userId: string): Promise<{ token: string; herioUserId: string }> {
  const { data: creds, error } = await admin
    .from("herio_user_credentials")
    .select("email, password_encrypted, password_iv, herio_user_id, token, token_expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !creds) throw new Error("Herio account not connected");
  const c = creds as HerioCreds;

  const expired = c.token_expires_at && new Date(c.token_expires_at).getTime() < Date.now() + 60_000;
  if (c.token && !expired && c.herio_user_id) {
    return { token: c.token, herioUserId: c.herio_user_id };
  }

  // Re-login
  const password = await decryptPassword(c.password_encrypted, c.password_iv);
  const res = await herioLogin(c.email, password);
  await admin.from("herio_user_credentials").update({
    token: res.token ?? null,
    herio_user_id: res.userId ?? null,
    token_expires_at: res.expiresAt ?? null,
    last_login_at: new Date().toISOString(),
    last_error: null,
  }).eq("user_id", userId);

  if (!res.token || !res.userId) throw new Error("Herio login returned no token");
  return { token: res.token, herioUserId: res.userId };
}

async function herioFetch(path: string, token: string, options: RequestInit = {}) {
  const res = await fetch(`${HERIO_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data: any = {};
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const detail = typeof data === "object"
      ? JSON.stringify(data).slice(0, 800)
      : String(text).slice(0, 800);
    throw new Error(`Herio API ${path} [${res.status}]: ${detail}`);
  }
  return data;
}

// Try several Herio candidate endpoint variants for a given job
async function fetchCandidatesForJob(jobId: string, token: string, isRemote: boolean) {
  const basePrefix = isRemote ? "/BusinessUserRemoteJobs" : "/BusinessUserRegularJobs";
  const variants = [
    `${basePrefix}/getJobApplicants/${jobId}`,
    `${basePrefix}/getApplicants/${jobId}`,
    `${basePrefix}/getAcceptedUsersByJobId/${jobId}`,
    `${basePrefix}/getJobAcceptedUsers/${jobId}`,
    `${basePrefix}/getJobUsers/${jobId}`,
    `${basePrefix}/getJobCandidates/${jobId}`,
    `${basePrefix}/getJobAppliedUsers/${jobId}`,
    `${basePrefix}/getApplicantsByJobId/${jobId}`,
    `${basePrefix}/getApprovedUsers/${jobId}`,
    `${basePrefix}/getJobUsersInfo/${jobId}`,
    `${basePrefix}/getJobDetails/${jobId}`,
    `${basePrefix}/getJob/${jobId}`,
  ];
  for (const path of variants) {
    try {
      const res = await fetch(`${HERIO_BASE}${path}`, {
        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (!res.ok) continue;
      const text = await res.text();
      let data: any = {};
      try { data = JSON.parse(text); } catch { continue; }
      const arr = Array.isArray(data)
        ? data
        : (data?.users ?? data?.applicants ?? data?.candidates ?? data?.items
          ?? data?.data ?? data?.result ?? data?.acceptedUsers ?? data?.appliedUsers
          ?? (Array.isArray(data?.job?.users) ? data.job.users : null)
          ?? (Array.isArray(data?.job?.applicants) ? data.job.applicants : null));
      if (Array.isArray(arr)) {
        console.log(`[candidates] ${path} -> ${arr.length}`);
        return { endpoint: path, candidates: arr };
      }
    } catch (_e) { /* try next */ }
  }
  return { endpoint: null, candidates: [] };
}

Deno.serve(withSafeErrors('herio-jobs-sync', async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const token = authHeader.replace("Bearer ", "");
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
  if (claimsError || !claimsData?.claims) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const userId = claimsData.claims.sub as string;

  const ip = getClientIP(req);
  const rl = await checkRateLimit(`herio-jobs:${userId}:${ip}`, RATE_LIMITS.STANDARD);
  if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  let body: any = {};
  try { body = await req.json(); } catch { /* allow empty */ }
  const action = body.action ?? "list";
  const startedAt = Date.now();

  try {
    const { token: herioToken, herioUserId } = await getValidToken(admin, userId);

    if (action === "list") {
      // Pull all jobs from Herio
      const data = await herioFetch(`/BusinessUserRegularJobs/getAllJobs/${herioUserId}`, herioToken);
      // Also fetch remote jobs separately
      let remoteData: any = null;
      try {
        remoteData = await herioFetch(`/BusinessUserRemoteJobs/getAllJobs/${herioUserId}`, herioToken);
      } catch (_e) { /* ignore if endpoint differs */ }

      const extract = (d: any): any[] =>
        Array.isArray(d) ? d : (d?.jobs ?? d?.items ?? d?.data ?? d?.result ?? []);
      const regularJobs = extract(data);
      const remoteJobs = extract(remoteData).map((j: any) => ({ ...j, isRemote: true }));
      const jobs: any[] = [...regularJobs, ...remoteJobs];

      // Diagnostic log so we can see what Herio actually returned
      console.log("[herio-list] regular:", regularJobs.length, "remote:", remoteJobs.length,
        "rawRegularType:", Array.isArray(data) ? "array" : typeof data,
        "rawRegularKeys:", data && typeof data === "object" ? Object.keys(data).slice(0, 10) : null,
        "sample:", JSON.stringify(jobs[0] ?? null).slice(0, 300));

      // Mirror to herio_jobs
      for (const j of jobs) {
        const herioJobId = String(j.id ?? j.jobId ?? j.guid ?? "");
        if (!herioJobId) continue;
        await admin.from("herio_jobs").upsert({
          user_id: userId,
          herio_job_id: herioJobId,
          job_type: j.isRemote ? "remote" : "regular",
          title: j.title ?? j.jobTitle ?? "Untitled",
          description: j.description ?? null,
          location: j.location ?? j.address ?? null,
          pay_rate: j.payRate ?? j.salary ?? null,
          status: j.status ?? (j.isCancelled ? "cancelled" : "active"),
          start_date: j.startDate ?? null,
          end_date: j.endDate ?? null,
          raw_data: j,
          last_synced_at: new Date().toISOString(),
        }, { onConflict: "herio_job_id,user_id" });
      }

      // Sync candidates for each job (best-effort)
      let totalCandidates = 0;
      let candidatesEndpoint: string | null = null;
      for (const j of jobs) {
        const herioJobId = String(j.id ?? j.jobId ?? j.guid ?? "");
        if (!herioJobId) continue;
        const { endpoint: ep, candidates } = await fetchCandidatesForJob(
          herioJobId, herioToken, !!j.isRemote
        );
        if (ep && !candidatesEndpoint) candidatesEndpoint = ep;
        totalCandidates += candidates.length;
        for (const c of candidates) {
          const candId = String(c.id ?? c.userId ?? c.user?.id ?? c.applicantId ?? "");
          if (!candId) continue;
          const fullName = c.fullName ?? c.full_name ?? c.name
            ?? [c.firstName, c.lastName].filter(Boolean).join(" ")
            ?? c.user?.fullName ?? "Unknown";
          await admin.from("herio_candidates").upsert({
            user_id: userId,
            herio_candidate_id: candId,
            herio_job_id: herioJobId,
            full_name: fullName,
            phone: c.phone ?? c.phoneNumber ?? c.user?.phone ?? null,
            photo_url: c.photoUrl ?? c.photo ?? c.avatar ?? c.user?.photoUrl ?? null,
            status: c.status ?? (c.isAccepted ? "accepted" : c.isConfirmed ? "confirmed" : "applied"),
            applied_at: c.appliedAt ?? c.applyTime ?? c.createdAt ?? null,
            confirmed_at: c.confirmedAt ?? c.confirmTime ?? null,
            arrived_at: c.arrivedAt ?? c.arriveTime ?? null,
            rating: typeof c.rating === "number" ? c.rating : null,
            feedback_text: c.feedback ?? c.review ?? null,
            raw_data: c,
            last_synced_at: new Date().toISOString(),
          }, { onConflict: "herio_candidate_id,user_id" });
        }
      }

      await admin.from("herio_sync_log").insert({
        user_id: userId, endpoint: "/BusinessUserRegularJobs/getAllJobs",
        method: "GET", status_code: 200, duration_ms: Date.now() - startedAt,
        error_message: jobs.length === 0
          ? `Herio returned 0 jobs. RegularType=${Array.isArray(data) ? "array" : typeof data}, keys=${data && typeof data === "object" ? Object.keys(data).slice(0, 5).join(",") : "n/a"}`
          : `Jobs=${jobs.length}, Candidates=${totalCandidates}, CandEndpoint=${candidatesEndpoint ?? "none"}`,
      });

      const { data: synced } = await admin
        .from("herio_jobs")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      const { data: syncedCands } = await admin
        .from("herio_candidates")
        .select("*")
        .eq("user_id", userId)
        .order("applied_at", { ascending: false, nullsFirst: false });

      return new Response(JSON.stringify({
        jobs: synced ?? [],
        candidates: syncedCands ?? [],
        candidates_total: totalCandidates,
        candidates_endpoint: candidatesEndpoint,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "candidates") {
      // Return only candidates from DB
      const { data: cands } = await admin
        .from("herio_candidates")
        .select("*")
        .eq("user_id", userId)
        .order("applied_at", { ascending: false, nullsFirst: false });
      return new Response(JSON.stringify({ candidates: cands ?? [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "push") {
      const j = body.job ?? {};
      if (!j.jobPossition || !j.jobStartTime || !j.jobEndTime) {
        return new Response(JSON.stringify({
          error: "სავალდებულო ველები: jobPossition, jobStartTime, jobEndTime"
        }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const isRemote = !!j.isRemote;
      let endpoint: string;
      let payload: Record<string, any>;

      // Herio expects Languages as LanguageItem objects with Language/Level keys
      // Skills appears to accept plain strings based on prior errors — keep as strings
      const skillsArr: string[] = (Array.isArray(j.skills) ? j.skills : [])
        .map((s: any) => typeof s === "string" ? s : (s?.name ?? String(s)))
        .filter(Boolean);
      const languagesArr = (Array.isArray(j.languages) ? j.languages : [])
        .map((l: any) => {
          if (typeof l === "string") return { Language: l, Level: "Intermediate" };
          return {
            Language: l?.Language ?? l?.language ?? l?.name ?? String(l),
            Level: l?.Level ?? l?.level ?? "Intermediate"
          };
        });

      if (isRemote) {
        // Remote job payload (POST /BusinessUserRemoteJobs/addJob)
        endpoint = "/BusinessUserRemoteJobs/addJob";
        payload = {
          userId: herioUserId,
          jobPossition: j.jobPossition,
          jobDescription: j.jobDescription ?? "",
          jobStartTime: j.jobStartTime,
          jobEndTime: j.jobEndTime,
          workerCount: Number(j.workerCount ?? 1),
          workerPay: Number(j.workerPay ?? 0),
          currency: j.currency ?? "GEL",
          experience: j.experience ?? "Mid",
          projectLength: j.projectLength ?? "Short",
          skills: skillsArr,
          languages: languagesArr,
        };
      } else {
        // Regular job with location (POST /BusinessUserRegularJobs/addJobWithLocation)
        if (!j.city || !j.street) {
          return new Response(JSON.stringify({
            error: "Regular vacancy-სთვის city და street სავალდებულოა"
          }), {
            status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        endpoint = "/BusinessUserRegularJobs/addJobWithLocation";
        payload = {
          userId: herioUserId,
          jobPossition: j.jobPossition,
          jobDescription: j.jobDescription ?? "",
          jobStartTime: j.jobStartTime,
          jobEndTime: j.jobEndTime,
          workerCount: Number(j.workerCount ?? 1),
          hourlyRate: Number(j.hourlyRate ?? 0),
          currency: j.currency ?? "GEL",
          city: j.city,
          street: j.street,
          unform: j.unform ?? "Casual",
          experience: j.experience ?? "Mid",
          latitude: j.latitude ?? null,
          longitude: j.longitude ?? null,
          skills: skillsArr,
          languages: languagesArr,
        };
      }

      console.log("[herio-push] endpoint:", endpoint, "payload:", JSON.stringify(payload).slice(0, 500));

      const data = await herioFetch(endpoint, herioToken, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      await admin.from("herio_sync_log").insert({
        user_id: userId, endpoint, method: "POST",
        status_code: 200, duration_ms: Date.now() - startedAt,
      });

      return new Response(JSON.stringify({ success: true, herio_response: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "cancel") {
      const herioJobId = body.herio_job_id;
      if (!herioJobId) {
        return new Response(JSON.stringify({ error: "herio_job_id required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const data = await herioFetch(`/BusinessUserRegularJobs/cancelJob/${herioJobId}`, herioToken, {
        method: "POST",
      });
      await admin.from("herio_jobs").update({ status: "cancelled", last_synced_at: new Date().toISOString() })
        .eq("user_id", userId).eq("herio_job_id", herioJobId);

      return new Response(JSON.stringify({ success: true, herio_response: data }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    await admin.from("herio_sync_log").insert({
      user_id: userId, endpoint: `/herio-jobs-sync/${action}`,
      method: "POST", status_code: 500, error_message: msg,
      duration_ms: Date.now() - startedAt,
    });
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
