import { describe, it, expect } from "vitest";
import { withCronRunLog, runStatus } from "./cronRunLog";

describe("cron run log", () => {
  it("maps HTTP status to run status", () => {
    expect(runStatus(200)).toBe("success");
    expect(runStatus(401)).toBe("unauthorized");
    expect(runStatus(500)).toBe("error");
  });
  it("logs one row with job name and status, and returns the response", async () => {
    const rows: Record<string, unknown>[] = [];
    const h = withCronRunLog("auto-checkout", () => new Response("ok", { status: 200 }), async (r) => { rows.push(r); });
    const res = await h(new Request("http://x", { method: "POST" }));
    expect(res.status).toBe(200);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ job_name: "auto-checkout", status: "success", http_status: 200 });
  });
  it("still returns the job response when logging fails", async () => {
    const h = withCronRunLog("x", () => new Response("no", { status: 500 }), async () => { throw new Error("db down"); });
    expect((await h(new Request("http://x", { method: "POST" }))).status).toBe(500);
  });
  it("does not log CORS preflight", async () => {
    const rows: unknown[] = [];
    const h = withCronRunLog("x", () => new Response(null), async (r) => { rows.push(r); });
    await h(new Request("http://x", { method: "OPTIONS" }));
    expect(rows).toHaveLength(0);
  });
});
