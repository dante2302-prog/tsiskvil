import { describe, it, expect } from "vitest";
import { insertNotificationsOnce, dedupeKey } from "./notifyOnce";

// Fake table that enforces the unique dedupe_key index like Postgres does.
function fakeDb() {
  const rows = new Map<string, Record<string, unknown>>();
  return {
    rows,
    from: () => ({
      upsert: async (batch: Record<string, unknown>[], opts: { onConflict: string; ignoreDuplicates: boolean }) => {
        for (const r of batch) {
          const k = r[opts.onConflict] as string;
          if (rows.has(k)) { if (!opts.ignoreDuplicates) return { error: "duplicate" }; continue; }
          rows.set(k, r);
        }
        return { error: null };
      },
    }),
  };
}

const date = "2026-11-04";

// Mirrors how each job builds its rows for one run.
const jobs: Record<string, () => (Record<string, unknown> & { dedupe_key: string })[]> = {
  "daily-notifications": () => [
    { title: "birthday", dedupe_key: dedupeKey("daily-notifications", "birthday", "emp-1", "all", date) },
    { title: "welcome", dedupe_key: dedupeKey("daily-notifications", "new-employee", "emp-2", "all", "once") },
  ],
  "contract-expiry-notifications": () => [
    { user_id: "u1", dedupe_key: dedupeKey("contract-expiry", "d30", "c1", "u1", date) },
    { user_id: "mgr", dedupe_key: dedupeKey("contract-expiry", "d30", "c1", "mgr", date) },
    { user_id: "hr", dedupe_key: dedupeKey("contract-expiry", "hr-d30", "summary", "hr", date) },
    { user_id: "hr", dedupe_key: dedupeKey("contract-expiry", "hr-d30", "summary", "hr", date) }, // admin+hr same user
  ],
  "document-reminders": () => [
    { user_id: "u1", dedupe_key: `document-reminders:unsigned:sig-1:u1:${date}` },
  ],
};

describe("scheduled notifications are idempotent per Tbilisi date", () => {
  for (const [name, build] of Object.entries(jobs)) {
    it(`${name}: running twice creates no duplicates`, async () => {
      const db = fakeDb();
      await insertNotificationsOnce(db, build());
      const afterFirst = db.rows.size;
      await insertNotificationsOnce(db, build());
      expect(afterFirst).toBeGreaterThan(0);
      expect(db.rows.size).toBe(afterFirst);
    });
  }

  it("a new Tbilisi date produces a new key", () => {
    expect(dedupeKey("contract-expiry", "d7", "c1", "u1", "2026-11-04"))
      .not.toBe(dedupeKey("contract-expiry", "d7", "c1", "u1", "2026-11-05"));
  });
});
