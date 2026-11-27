export const WEEKDAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
export type DayEntry = { start: string; end: string; break: number };
export type DaySchedules = Partial<Record<string, DayEntry>>;

export interface TemplateLike {
  start_time?: string | null;
  end_time?: string | null;
  break_duration?: number | null;
  no_break?: boolean | null;
  work_days?: string[] | null;
  day_schedules?: DaySchedules | null | unknown;
}

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };

export function spanHours(start: string, end: string, breakMin: number): number {
  let d = toMin(end) - toMin(start);
  if (d < 0) d += 24 * 60;
  return Math.max(0, (d - (breakMin || 0)) / 60);
}

export function dayKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(`${date.slice(0, 10)}T12:00:00`) : date;
  return WEEKDAY_KEYS[d.getDay()];
}

/** Planned hours for a template on a given date; null when the template has no times. */
export function templatePlannedHours(t: TemplateLike, date: Date | string): number | null {
  const key = dayKey(date);
  if (t.work_days && t.work_days.length > 0 && !t.work_days.includes(key)) return 0;
  const entry = (t.day_schedules as DaySchedules | null)?.[key];
  if (entry?.start && entry?.end) return spanHours(entry.start, entry.end, Number(entry.break) || 0);
  if (!t.start_time || !t.end_time) return null;
  return spanHours(t.start_time, t.end_time, t.no_break ? 0 : Number(t.break_duration) || 0);
}
