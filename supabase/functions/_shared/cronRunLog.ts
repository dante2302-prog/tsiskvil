// Records each background-job invocation in public.cron_run_log (service role only).
// Logging failures never affect the job itself.
type Handler = (req: Request) => Response | Promise<Response>;
type Insert = (row: Record<string, unknown>) => Promise<void>;

async function defaultInsert(row: Record<string, unknown>): Promise<void> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return;
  await fetch(`${url}/rest/v1/cron_run_log`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify(row),
  });
}

export function runStatus(httpStatus: number): "success" | "error" | "unauthorized" {
  if (httpStatus === 401 || httpStatus === 403) return "unauthorized";
  return httpStatus >= 200 && httpStatus < 300 ? "success" : "error";
}

export function withCronRunLog(jobName: string, handler: Handler, insert: Insert = defaultInsert): Handler {
  return async (req: Request) => {
    if (req.method === "OPTIONS") return handler(req);
    const startedAt = new Date().toISOString();
    let httpStatus = 500;
    try {
      const res = await handler(req);
      httpStatus = res.status;
      return res;
    } finally {
      try {
        await insert({ job_name: jobName, started_at: startedAt, finished_at: new Date().toISOString(), status: runStatus(httpStatus), http_status: httpStatus });
      } catch (_) { /* never fail the job because of logging */ }
    }
  };
}
