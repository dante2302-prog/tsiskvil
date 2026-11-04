// Pure shift-aware auto-checkout decision (all times are Asia/Tbilisi wall-clock).

export const GRACE_MINUTES = 60;
export const FALLBACK_HOURS = 16;

const dayIndex = (date: string) => Math.floor(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86400000);
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
const fmt = (abs: number) => { const m = ((abs % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00`; };

export type Decision =
  | { close: false }
  | { close: true; checkOut: string; reason: "shift_end" | "fallback_16h"; shiftEnd?: string };

/**
 * @param recordDate attendance date (YYYY-MM-DD)
 * @param checkIn    check-in time (HH:MM[:SS])
 * @param shift      scheduled start/end for that date, if known; end <= start means it crosses midnight
 * @param nowDate    current Tbilisi date
 * @param nowTime    current Tbilisi time (HH:MM)
 */
export function decideAutoCheckout(
  recordDate: string,
  checkIn: string,
  shift: { start: string; end: string } | null,
  nowDate: string,
  nowTime: string,
): Decision {
  const base = dayIndex(recordDate) * 1440;
  const now = dayIndex(nowDate) * 1440 + toMin(nowTime);
  const inAbs = base + toMin(checkIn);

  if (shift?.start && shift?.end) {
    const s = toMin(shift.start), e = toMin(shift.end);
    const endAbs = base + e + (e <= s ? 1440 : 0); // overnight shift ends next day
    if (now >= endAbs + GRACE_MINUTES) {
      return { close: true, checkOut: fmt(endAbs), reason: "shift_end", shiftEnd: shift.end.slice(0, 5) };
    }
    // Shift still running (or within grace): only the hard fallback may close it.
    if (now - inAbs >= FALLBACK_HOURS * 60) {
      return { close: true, checkOut: fmt(inAbs + FALLBACK_HOURS * 60), reason: "fallback_16h" };
    }
    return { close: false };
  }

  if (now - inAbs >= FALLBACK_HOURS * 60) {
    return { close: true, checkOut: fmt(inAbs + FALLBACK_HOURS * 60), reason: "fallback_16h" };
  }
  return { close: false };
}
