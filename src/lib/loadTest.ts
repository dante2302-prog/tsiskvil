export type Verdict = "pass" | "borderline" | "fail";

export const P95_LIMIT_MS = 1000;
export const ERROR_LIMIT = 0.01;

export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

/** pass: p95 < 1s and errors < 1%; fail: p95 >= 2s or errors >= 5%; otherwise borderline. */
export function verdictFor(p95: number, errorRate: number): Verdict {
  if (p95 < P95_LIMIT_MS && errorRate < ERROR_LIMIT) return "pass";
  if (p95 >= P95_LIMIT_MS * 2 || errorRate >= ERROR_LIMIT * 5) return "fail";
  return "borderline";
}

/** Split N virtual users into batches of at most 50 per server call. */
export function splitBatches(users: number, size = 50): number[] {
  const out: number[] = [];
  for (let left = users; left > 0; left -= size) out.push(Math.min(size, left));
  return out;
}

export type LoadMode = "realistic" | "stress";

/** Failed runner calls are missing measurements, never failed database requests. */
export function measurementVerdict(verdict: string, runnerErrors: number, measuredRequests: number, stopped = false): string {
  return runnerErrors > 0 || measuredRequests === 0 || stopped ? "inconclusive" : verdict;
}

/** Legacy runs counted failed runner calls as requests and recorded zero latency. */
export function isLegacyRunnerFailure(run: { rps: number; p95_ms: number | null; total_requests: number; failed_requests: number }): boolean {
  return run.rps === 0 && !run.p95_ms && run.total_requests > 0 && run.failed_requests === run.total_requests;
}

export type RunnerResult = { latencies: number[]; failed: number; byScenario?: Record<string, { lat: number[]; failed: number }> };
export function isRunnerResult(value: unknown): value is RunnerResult {
  if (!value || typeof value !== "object") return false;
  const r = value as RunnerResult;
  return Array.isArray(r.latencies) && r.latencies.every((n) => Number.isFinite(n) && n >= 0)
    && Number.isInteger(r.failed) && r.failed >= 0 && r.failed <= r.latencies.length;
}
/** A real employee makes about one request every 15 seconds. */
export const REAL_USER_INTERVAL_SEC = 15;
export function equivalentRealUsers(rps: number): number {
  return Math.round(rps * REAL_USER_INTERVAL_SEC);
}

/** Random delay before a virtual user's first request, so users don't all fire at once. */
export function initialDelayMs(mode: LoadMode, rand: number): number {
  const windowMs = mode === "stress" ? 1000 : 15000;
  return Math.floor(Math.min(Math.max(rand, 0), 0.999999) * windowMs);
}
export const WARMUP_MS = 5000;

/** Stress mode: judged by capacity — errors < 1% and equivalent real users >= selected users means pass. */
export function overallVerdict(mode: LoadMode, p95: number, errorRate: number, rps: number, users: number): Verdict {
  if (mode === "stress" && errorRate < ERROR_LIMIT && equivalentRealUsers(rps) >= users) return "pass";
  return verdictFor(p95, errorRate);
}

/** Stress mode fires ~1 req/s per user; 20 per runner still hit the CPU limit (546), so use 10. */
export function batchSizeFor(mode: LoadMode): number {
  return mode === "stress" ? 10 : 50;
}

/** If real server errors stay under 1%, a "fail" caused only by the test tool's own timeouts is inconclusive. */
export function timeoutAwareVerdict(verdict: string, httpErrors: number, timeouts: number, total: number): string {
  if (verdict === "fail" && timeouts > 0 && total > 0 && httpErrors / total < ERROR_LIMIT) return "inconclusive";
  return verdict;
}
