import { describe, it, expect } from "vitest";
import { tbilisiNow, addDays, monthEnd } from "./tbilisiTime";

describe("tbilisiNow", () => {
  it("rolls over to the next day after 20:00 UTC", () => {
    const t = tbilisiNow(new Date("2026-11-04T20:30:00Z"));
    expect(t.date).toBe("2026-11-05");
    expect(t.hour).toBe(0);
    expect(t.minute).toBe(30);
    expect(t.month).toBe(11);
    expect(t.day).toBe(5);
  });
  it("stays on the same day just before midnight", () => {
    const t = tbilisiNow(new Date("2026-03-01T19:59:00Z"));
    expect(t.date).toBe("2026-03-01");
    expect(t.hour).toBe(23);
  });
  it("date helpers", () => {
    expect(addDays("2026-03-01", -7)).toBe("2026-02-22");
    expect(monthEnd(2026, 2)).toBe("2026-02-28");
  });
});
