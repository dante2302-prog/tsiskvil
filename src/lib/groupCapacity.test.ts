import { describe, it, expect } from "vitest";
import { spanHours, limitForDate, wouldExceedLimit, classifyWorkers, groupLimitMessage } from "./groupCapacity";

describe("group hours pool", () => {
  it("uses the weekday-specific limit", () => {
    const limits = { 1: 50, 6: 70 };
    expect(limitForDate(limits, new Date(2026, 10, 2))).toBe(50); // Monday
    expect(limitForDate(limits, new Date(2026, 10, 7))).toBe(70); // Saturday
  });

  it("allows a shift that fills the limit exactly and blocks one hour more", () => {
    expect(wouldExceedLimit(45, 5, 50)).toBe(false);
    expect(wouldExceedLimit(45, 6, 50)).toBe(true);
  });

  it("marks the 11th 5-hour worker as over a 50h limit", () => {
    const workers = Array.from({ length: 11 }, (_, i) => ({
      employeeId: `e${i + 1}`,
      checkIn: `09:${String(i).padStart(2, "0")}`,
      hours: 5,
    }));
    const res = classifyWorkers(workers, 50);
    expect(res.filter((w) => !w.overLimit)).toHaveLength(10);
    expect(res[10]).toMatchObject({ employeeId: "e11", overLimit: true });
  });

  it("handles overnight shifts and breaks", () => {
    expect(spanHours("22:00", "06:00", 60)).toBe(7);
  });

  it("translates the database limit error", () => {
    expect(groupLimitMessage({ message: "GROUP_LIMIT_EXCEEDED:50" })).toBe(
      "ჯგუფის დღიური ლიმიტი (50 სთ) ამოწურულია. ცვლის დამატება შეუძლებელია."
    );
  });
});
