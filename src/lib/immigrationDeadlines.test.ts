import { describe, it, expect } from "vitest";
import { immigrationStatus } from "./immigrationDeadlines";

const base = { work_permit_received_at: null, residence_applied: false, residence_applied_at: null, residence_received: false, residence_expires_at: null };

describe("immigration deadlines", () => {
  it("residence application due 10 days after permit", () => {
    const s = immigrationStatus({ ...base, work_permit_received_at: "2026-10-01" }, "2026-10-05");
    expect(s.dueDate).toBe("2026-10-11");
    expect(s.level).toBe("ok");
  });
  it("critical after 10 days without application", () => {
    expect(immigrationStatus({ ...base, work_permit_received_at: "2026-10-01" }, "2026-10-12").level).toBe("critical");
  });
  it("warning within 3 days of deadline", () => {
    expect(immigrationStatus({ ...base, work_permit_received_at: "2026-10-01" }, "2026-10-08").level).toBe("warning");
  });
  it("residence must be received within 30 days of application", () => {
    const r = { ...base, work_permit_received_at: "2026-10-01", residence_applied: true, residence_applied_at: "2026-10-05" };
    expect(immigrationStatus(r, "2026-11-04").dueDate).toBe("2026-11-04");
    expect(immigrationStatus(r, "2026-11-05").level).toBe("critical");
  });
  it("expiry warns 30 days before", () => {
    const r = { ...base, work_permit_received_at: "2026-01-01", residence_applied: true, residence_applied_at: "2026-01-05", residence_received: true, residence_expires_at: "2026-12-01" };
    expect(immigrationStatus(r, "2026-11-01").level).toBe("warning");
    expect(immigrationStatus(r, "2026-10-01").level).toBe("ok");
  });
});
