export type HourlyRateMethod = 'fixed_160' | 'calendar_month';

/** Monthly hour norm used as the salary divisor for the hourly rate. */
export function monthlyWorkingHours(
  year: number,
  month: number, // 1-12
  method: HourlyRateMethod = 'fixed_160',
  holidayDates: Iterable<string> = [],
): number {
  if (method !== 'calendar_month') return 160;
  const holidays = new Set(holidayDates);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let workDays = 0;
  for (let d = 1; d <= days; d++) {
    const dow = new Date(Date.UTC(year, month - 1, d)).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (holidays.has(iso)) continue;
    workDays++;
  }
  return workDays * 8;
}
