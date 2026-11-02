// Group daily hours pool helpers (mirrors DB functions span_hours / enforce_group_shift_limit).

/** Hours between two "HH:mm[:ss]" times; overnight spans wrap; break in minutes. */
export function spanHours(start: string, end: string, breakMin = 0): number {
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  let diff = toMin(end) - toMin(start);
  if (diff < 0) diff += 24 * 60;
  return Math.max(0, (diff - (breakMin || 0)) / 60);
}

/** Limit for a date by weekday (0 = Sunday). Undefined = no limit. */
export function limitForDate(limits: Record<number, number>, date: Date): number | undefined {
  return limits[date.getDay()];
}

/** A new shift is allowed only if planned + new stays within the limit. */
export function wouldExceedLimit(plannedHours: number, newHours: number, limit: number | undefined): boolean {
  if (limit === undefined || limit === null) return false;
  return plannedHours + newHours > limit + 1e-9;
}

export interface WorkerHours {
  employeeId: string;
  checkIn: string; // HH:mm
  hours: number;
}

/** Orders by check-in; workers whose cumulative hours exceed the limit are "over". */
export function classifyWorkers(workers: WorkerHours[], limit: number) {
  const sorted = [...workers].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  let total = 0;
  return sorted.map((w) => {
    total += w.hours;
    return { ...w, cumulative: total, overLimit: total > limit + 1e-9 };
  });
}

export type UsageLevel = "ok" | "warning" | "critical";
export function usageLevel(used: number, limit: number): UsageLevel {
  if (limit <= 0) return used > 0 ? "critical" : "ok";
  if (used > limit) return "critical";
  if (used >= limit * 0.9) return "warning";
  return "ok";
}

/** Converts DB GROUP_LIMIT_EXCEEDED errors into the user-facing message. */
export function groupLimitMessage(err: { message?: string } | null | undefined, lang: "ka" | "en" = "ka"): string | null {
  const m = err?.message?.match(/GROUP_LIMIT_EXCEEDED:([\d.]+)/);
  if (!m) return null;
  return lang === "en"
    ? `Group daily limit (${m[1]} h) is exhausted. The shift cannot be added.`
    : `ჯგუფის დღიური ლიმიტი (${m[1]} სთ) ამოწურულია. ცვლის დამატება შეუძლებელია.`;
}
