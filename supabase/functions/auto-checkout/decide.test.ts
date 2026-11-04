import { describe, it, expect } from "vitest";
import { decideAutoCheckout } from "./decide";

describe("auto-checkout is shift-aware", () => {
  const day = { start: "09:00", end: "18:00" };

  it("does not close before shift end + 60 min grace", () => {
    expect(decideAutoCheckout("2026-11-04", "09:00", day, "2026-11-04", "18:30").close).toBe(false);
  });

  it("closes after shift end + grace, at the shift end time", () => {
    expect(decideAutoCheckout("2026-11-04", "09:00", day, "2026-11-04", "19:00"))
      .toEqual({ close: true, checkOut: "18:00:00", reason: "shift_end", shiftEnd: "18:00" });
  });

  it("does not close an overnight shift at midnight", () => {
    const night = { start: "22:00", end: "06:00" };
    expect(decideAutoCheckout("2026-11-04", "22:00", night, "2026-11-04", "23:30").close).toBe(false);
    expect(decideAutoCheckout("2026-11-04", "22:00", night, "2026-11-05", "06:30").close).toBe(false);
  });

  it("closes an overnight shift the next morning after grace", () => {
    const night = { start: "22:00", end: "06:00" };
    const d = decideAutoCheckout("2026-11-04", "22:00", night, "2026-11-05", "07:00");
    expect(d).toMatchObject({ close: true, checkOut: "06:00:00", reason: "shift_end" });
  });

  it("without a schedule, closes only after 16 hours", () => {
    expect(decideAutoCheckout("2026-11-04", "08:00", null, "2026-11-04", "23:30").close).toBe(false);
    expect(decideAutoCheckout("2026-11-04", "08:00", null, "2026-11-05", "00:00"))
      .toMatchObject({ close: true, checkOut: "00:00:00", reason: "fallback_16h" });
  });
});
