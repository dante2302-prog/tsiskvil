import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { checkRateLimit, getClientIP, RATE_LIMITS } from "./_shared/rate-limiter.ts";
import { pricingInquirySchema } from "./pricing-inquiry/security.ts";

Deno.test("client IP prefers Cloudflare over forwarded values", () => {
  assertEquals(getClientIP(new Request("https://example.test", { headers: {
    "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "spoof, 198.51.100.4",
  } })), "203.0.113.9");
});
Deno.test("client IP uses last nonempty forwarded hop, never first", () => {
  assertEquals(getClientIP(new Request("https://example.test", { headers: {
    "x-forwarded-for": "spoof, 198.51.100.4, ",
  } })), "198.51.100.4");
});
Deno.test("database limiter preserves async result and configured window", async () => {
  const fetchOriginal = globalThis.fetch;
  const oldURL = Deno.env.get("SUPABASE_URL"), oldKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  Deno.env.set("SUPABASE_URL", "https://example.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "unit-test-fixture");
  try {
    globalThis.fetch = async (_input, init) => {
      const body = init && "body" in init ? init.body : undefined;
      assertEquals(JSON.parse(String(body)), { p_key: "test", p_max: 3, p_window_seconds: 300 });
      return Response.json({ allowed: true, remaining: 2, resetTime: 123000 });
    };
    assertEquals(await checkRateLimit("test", RATE_LIMITS.VERY_STRICT), { allowed: true, remaining: 2, resetTime: 123000 });
  } finally {
    globalThis.fetch = fetchOriginal;
    if (oldURL === undefined) Deno.env.delete("SUPABASE_URL"); else Deno.env.set("SUPABASE_URL", oldURL);
    if (oldKey === undefined) Deno.env.delete("SUPABASE_SERVICE_ROLE_KEY"); else Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", oldKey);
  }
});
Deno.test("database failure denies requests instead of using local counters", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new Error("unavailable"); };
    assertEquals((await checkRateLimit("test")).allowed, false);
  } finally { globalThis.fetch = original; }
});
const valid = { company_name: "Test Company", contact_person: "Test Person", email: "test@example.test" };
Deno.test("pricing rejects text over 2000 characters", () => {
  assertEquals(pricingInquirySchema.safeParse({ ...valid, additional_notes: "x".repeat(2000) }).success, true);
  assertEquals(pricingInquirySchema.safeParse({ ...valid, additional_notes: "x".repeat(2001) }).success, false);
});
Deno.test("pricing never accepts caller-controlled status or internal notes", () => {
  assertEquals(pricingInquirySchema.safeParse({ ...valid, status: "approved" }).success, false);
  assertEquals(pricingInquirySchema.safeParse({ ...valid, internal_notes: "injected" }).success, false);
});
Deno.test("pricing bounds arrays at 30 entries", () => {
  assertEquals(pricingInquirySchema.safeParse({ ...valid, modules_needed: Array(30).fill("HR") }).success, true);
  assertEquals(pricingInquirySchema.safeParse({ ...valid, modules_needed: Array(31).fill("HR") }).success, false);
});