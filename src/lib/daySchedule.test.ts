import { describe, it, expect } from "vitest";
import { templatePlannedHours } from "./daySchedule";

const admin = {
  start_time: "09:00", end_time: "18:00", break_duration: 60,
  work_days: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
  day_schedules: {
    monday: { start: "09:00", end: "18:00", break: 60 }, tuesday: { start: "09:00", end: "18:00", break: 60 },
    wednesday: { start: "09:00", end: "18:00", break: 60 }, thursday: { start: "09:00", end: "18:00", break: 60 },
    friday: { start: "09:00", end: "13:00", break: 0 }, saturday: { start: "09:00", end: "13:00", break: 0 },
  },
};

describe("administration 40h template", () => {
  it("Mon–Thu plan 8h", () => expect(templatePlannedHours(admin, "2026-11-23")).toBe(8));
  it("Friday plan 4h", () => expect(templatePlannedHours(admin, "2026-11-27")).toBe(4));
  it("Saturday plan 4h", () => expect(templatePlannedHours(admin, "2026-11-28")).toBe(4));
  it("Sunday is off", () => expect(templatePlannedHours(admin, "2026-11-29")).toBe(0));
  it("week totals 40h", () => {
    const days = ["2026-11-23","2026-11-24","2026-11-25","2026-11-26","2026-11-27","2026-11-28","2026-11-29"];
    expect(days.reduce((s, d) => s + (templatePlannedHours(admin, d) ?? 0), 0)).toBe(40);
  });
  it("Friday till 16:00 gives 3h overtime", () => expect(7 - templatePlannedHours(admin, "2026-11-27")!).toBe(3));
  it("editing Friday end to 14:00 gives 5h", () => {
    const t = { ...admin, day_schedules: { ...admin.day_schedules, friday: { start: "09:00", end: "14:00", break: 0 } } };
    expect(templatePlannedHours(t, "2026-11-27")).toBe(5);
  });
});
