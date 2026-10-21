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
/** A real employee makes about one request every 15 seconds. */
export const REAL_USER_INTERVAL_SEC = 15;
export function equivalentRealUsers(rps: number): number {
  return Math.round(rps * REAL_USER_INTERVAL_SEC);
}
