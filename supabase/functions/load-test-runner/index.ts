import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Read-only scenarios a normal employee/HR session performs.
const SCENARIOS = [
  "employees?select=id,full_name,position,department&limit=50",
  "attendance?select=id,check_in,check_out&order=check_in.desc&limit=30",
  "leave_requests?select=id,status,start_date,end_date&limit=30",
  "notifications?select=id,title,is_read&order=created_at.desc&limit=20",
  "announcements?select=id,title&limit=10",
  "departments?select=id,name&limit=50",
];

Deno.serve(withSafeErrors('load-test-runner', async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !anon) return json({ error: "internal" }, 500);
    const supabase = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const token = authHeader.slice(7);
    const { data: claims, error } = await supabase.auth.getClaims(token);
    if (error || !claims?.claims) return json({ error: "Unauthorized" }, 401);
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: claims.claims.sub, _role: "admin" });
    if (!isAdmin) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const users = Math.floor(Number(body.users));
    const seconds = Math.floor(Number(body.seconds));
    const realistic = body.mode !== "stress";
    const warmup = body.warmup === true;
    const start = Date.now();
    if (!(users >= 1 && users <= 50) || !(seconds >= 5 && seconds <= 60)) return json({ error: "users 1-50, seconds 5-60" }, 400);

    const latencies: number[] = [];
    const warmupLatencies: number[] = [];
    const byScenario: Record<string, { lat: number[]; failed: number }> = {};
    let failed = 0, timeouts = 0, httpErrors = 0;
    const end = Date.now() + seconds * 1000;
    const headers = { apikey: anon, Authorization: authHeader };
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, Math.max(0, Math.min(ms, end - Date.now()))));

    const worker = async (i: number) => {
      let n = i;
      // Stagger first request so users don't all fire in the same instant.
      await pause(Math.floor(Math.random() * (realistic ? 15000 : 1000)));
      while (Date.now() < end) {
        const path = SCENARIOS[n++ % SCENARIOS.length];
        const t = performance.now();
        const name = path.split("?")[0];
        const bucket = (byScenario[name] ??= { lat: [], failed: 0 });
        try {
          const r = await fetch(`${url}/rest/v1/${path}`, { headers, signal: AbortSignal.timeout(Math.max(1, Math.min(10000, end - Date.now()))) });
          await r.body?.cancel(); // headers received = response measured; skip body to save runner CPU
          if (!r.ok && !(warmup && Date.now() - start < 5000)) { failed++; httpErrors++; bucket.failed++; }
        } catch { if (!(warmup && Date.now() - start < 5000)) { failed++; timeouts++; bucket.failed++; } }
        const ms = Math.round(performance.now() - t);
        if (warmup && Date.now() - start < 5000) warmupLatencies.push(ms); else { latencies.push(ms); bucket.lat.push(ms); }
        await pause(realistic ? 5000 + Math.random() * 10000 : 300 + Math.random() * 700); // think time bounded by the round deadline
      }
    };
    await Promise.all(Array.from({ length: users }, (_, i) => worker(i)));
    return json({ latencies, warmupLatencies, byScenario, failed, timeouts, httpErrors, seconds });
  } catch (_e) {
    return json({ error: "internal" }, 500);
  }
}));
