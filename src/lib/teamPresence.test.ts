import { describe, it, expect } from "vitest";
import { isStillInOffice, buildAcknowledgments, minutesSince } from "./teamPresence";

describe("team presence on logout", () => {
  it("checked in without check-out means still in office", () => {
    expect(isStillInOffice({ check_in: "09:00", check_out: null })).toBe(true);
    expect(isStillInOffice({ check_in: "09:00", check_out: "18:00" })).toBe(false);
  });

  it("unanswered employees are not saved, so signing out without answers saves nothing", () => {
    const rows = [
      { employee_id: "a", full_name: "A", check_in: "09:00", shift_end: "18:00", work_date: "2026-11-03" },
      { employee_id: "b", full_name: "B", check_in: "09:00", shift_end: "18:00", work_date: "2026-11-03" },
    ];
    expect(buildAcknowledgments(rows, {})).toEqual([]);
    expect(buildAcknowledgments(rows, { a: "agree" }).map((x) => x.employee_id)).toEqual(["a"]);
  });

  it("time in office counts from check-in", () => {
    expect(minutesSince("09:00", new Date(2026, 10, 3, 19, 30))).toBe(630);
  });
});
