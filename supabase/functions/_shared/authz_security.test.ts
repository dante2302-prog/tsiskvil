import "https://deno.land/std@0.224.0/dotenv/load.ts";
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const URL_ = Deno.env.get("VITE_SUPABASE_URL")!;
const ANON = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;
const FNS = ["demo-provision", "process-monthly-payroll", "generate-contract", "analyze-cv-match", "ai-generate-hr-document"];

async function call(fn: string, auth?: string, body: unknown = {}) {
  const res = await fetch(`${URL_}/functions/v1/${fn}`, {
    method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: JSON.stringify(body),
  });
  await res.text();
  return res.status;
}

for (const fn of FNS) {
  Deno.test(`${fn}: missing auth is rejected`, async () => assertEquals(await call(fn), 401));
  Deno.test(`${fn}: anonymous key is rejected`, async () => assertEquals(await call(fn, ANON), 401));
  Deno.test(`${fn}: forged token is rejected`, async () => assertEquals(await call(fn, "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.bad"), 401));
}

Deno.test("payroll: body-supplied user id does not bypass auth", async () => {
  assertEquals(await call("process-monthly-payroll", ANON, { month: 1, year: 2026, triggered_by_user_id: "00000000-0000-0000-0000-000000000000" }), 401);
});
