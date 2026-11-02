import { describe, it, expect } from "vitest";
import { checkOvertime, parseOvertimeError, type ActualOvertime } from "./overtimeValidation";

const base: ActualOvertime = {
  worked_hours: 10, planned_hours: 8, max_overtime: 2,
  has_movement: true, has_open_entry: false, first_in: "09:00", last_out: "19:00",
};

describe("overtime vs actual movement", () => {
  it("blocks 3h when only 2h were actually worked", () => {
    expect(checkOvertime(3, base)).toEqual({ ok: false, reason: "exceeds", max: 2 });
  });
  it("allows exactly 2h", () => expect(checkOvertime(2, base).ok).toBe(true));
  it("allows less than actual", () => expect(checkOvertime(1.5, base).ok).toBe(true));
  it("blocks when no movement that day", () => {
    expect(checkOvertime(1, { ...base, has_movement: false }).ok).toBe(false);
  });
  it("blocks while employee has not checked out", () => {
    expect(checkOvertime(1, { ...base, has_open_entry: true })).toMatchObject({ reason: "open_entry" });
  });
  it("parses DB error", () => {
    expect(parseOvertimeError("OVERTIME_EXCEEDS_ACTUAL:3:2.00")).toEqual({ requested: 3, max: 2 });
  });
});
