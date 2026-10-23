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
  it("residence must be received 40 days after work permit regardless of application date", () => {
    const r = { ...base, work_permit_received_at: "2026-10-01", residence_applied: true, residence_applied_at: "2026-10-05" };
    expect(immigrationStatus(r, "2026-11-04").dueDate).toBe("2026-11-10");
    expect(immigrationStatus(r, "2026-11-10").level).toBe("critical");
    expect(immigrationStatus(r, "2026-11-11").level).toBe("critical");
  });
  it("warns employee and HR three days before residence receipt is due", () => {
    const r = { ...base, work_permit_received_at: "2026-10-01", residence_applied: true };
    expect(immigrationStatus(r, "2026-11-06").level).toBe("ok");
    expect(immigrationStatus(r, "2026-11-07")).toEqual({ level: "warning", stage: "await_residence", dueDate: "2026-11-10", daysLeft: 3 });
  });
  it("receipt deadline still applies when application is not marked", () => {
    const r = { ...base, work_permit_received_at: "2026-10-01" };
    expect(immigrationStatus(r, "2026-11-07").stage).toBe("await_residence");
    expect(immigrationStatus(r, "2026-11-10").level).toBe("critical");
  });
  it("stops receipt warnings when residence receipt is marked", () => {
    const r = { ...base, work_permit_received_at: "2026-10-01", residence_received: true };
    expect(immigrationStatus(r, "2026-11-10")).toEqual({ level: "ok", stage: "done", dueDate: null, daysLeft: null });
  });
  it("expiry warns 30 days before", () => {
    const r = { ...base, work_permit_received_at: "2026-01-01", residence_applied: true, residence_applied_at: "2026-01-05", residence_received: true, residence_expires_at: "2026-12-01" };
    expect(immigrationStatus(r, "2026-11-01").level).toBe("warning");
    expect(immigrationStatus(r, "2026-10-01").level).toBe("ok");
  });
});

describe("work permit rejection", () => {
  const base = { work_permit_received_at: null, residence_applied: false, residence_applied_at: null, residence_received: false, residence_expires_at: null };
  it("rejected without reapplication needs reapply", () => {
    expect(immigrationStatus({ ...base, work_permit_rejected: true, work_permit_reapplied_at: null }, "2026-10-23").stage).toBe("rejected_pending_reapply");
  });
  it("rejected and reapplied shows reapplied", () => {
    expect(immigrationStatus({ ...base, work_permit_rejected: true, work_permit_reapplied_at: "2026-10-20" }, "2026-10-23").stage).toBe("reapplied");
  });
});

describe("residence rejection", () => {
  const base = { work_permit_received_at: "2026-08-01", residence_applied: true, residence_applied_at: "2026-08-05", residence_received: false, residence_expires_at: null };
  it("rejected residence without reapplication needs reapply", () => {
    expect(immigrationStatus({ ...base, residence_rejected: true, residence_reapplied_at: null }, "2026-10-23").stage).toBe("residence_rejected_pending_reapply");
  });
  it("rejected residence and reapplied shows reapplied", () => {
    expect(immigrationStatus({ ...base, residence_rejected: true, residence_reapplied_at: "2026-10-20" }, "2026-10-23").stage).toBe("residence_reapplied");
  });
});
