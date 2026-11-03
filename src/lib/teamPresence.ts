export type Decision = "agree" | "disagree";

export interface StillInOfficeRow {
  employee_id: string;
  full_name: string | null;
  check_in: string | null;
  shift_end: string | null;
  work_date: string;
}

/** Someone counts as "still in the office" when they checked in but have no check-out. */
export function isStillInOffice(r: { check_in: string | null; check_out: string | null }): boolean {
  return !!r.check_in && !r.check_out;
}

/** Minutes between an "HH:MM[:SS]" check-in and now (same day). */
export function minutesSince(checkIn: string | null, now: Date = new Date()): number {
  if (!checkIn) return 0;
  const [h, m] = checkIn.split(":").map(Number);
  const diff = now.getHours() * 60 + now.getMinutes() - (h * 60 + (m || 0));
  return Math.max(0, diff);
}

/** Only answered rows are saved; unanswered ones are skipped (dialog is informational). */
export function buildAcknowledgments(rows: StillInOfficeRow[], decisions: Record<string, Decision | undefined>) {
  return rows
    .filter((r) => decisions[r.employee_id])
    .map((r) => ({
      employee_id: r.employee_id,
      work_date: r.work_date,
      decision: decisions[r.employee_id] as Decision,
      check_in_time: r.check_in,
    }));
}
