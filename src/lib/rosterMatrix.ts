import { addDays, addMonths, eachDayOfInterval, endOfMonth, format, startOfMonth, startOfWeek } from 'date-fns';
import { dayKey, spanHours, type DaySchedules, type TemplateLike } from './daySchedule';

export type RosterPeriod = 'week' | 'fortnight' | 'month';
export interface RosterShift {
  id: string;
  employee_id: string;
  shift_date: string;
  shift_name: string | null;
  start_time: string;
  end_time: string;
  break_duration: number | null;
  notes: string | null;
}
export interface RosterTemplate extends TemplateLike { id: string; name: string }

export function rosterDays(anchor: Date, period: RosterPeriod): Date[] {
  const start = period === 'month' ? startOfMonth(anchor) : startOfWeek(anchor, { weekStartsOn: 1 });
  return eachDayOfInterval({ start, end: period === 'month' ? endOfMonth(anchor) : addDays(start, period === 'week' ? 6 : 13) });
}

export function moveRosterPeriod(anchor: Date, period: RosterPeriod, direction: number): Date {
  return period === 'month' ? addMonths(startOfMonth(anchor), direction) : addDays(anchor, direction * (period === 'week' ? 7 : 14));
}

export function rosterTemplateTimes(template: RosterTemplate, date: Date) {
  const key = dayKey(date);
  if (template.work_days?.length && !template.work_days.includes(key)) return null;
  const entry = (template.day_schedules as DaySchedules | null)?.[key];
  const start_time = entry?.start || template.start_time;
  const end_time = entry?.end || template.end_time;
  if (!start_time || !end_time) return null;
  return { start_time: start_time.slice(0, 5), end_time: end_time.slice(0, 5), break_duration: entry ? Number(entry.break) || 0 : template.no_break ? 0 : Number(template.break_duration) || 0 };
}

export function rosterShiftTemplates<T extends { schedule_category?: string | null }>(rows: T[]): T[] {
  return rows.filter(row => row.schedule_category === 'shifts');
}

export function indexRosterShifts(shifts: RosterShift[]) {
  const index = new Map<string, RosterShift[]>();
  for (const shift of shifts) {
    const key = `${shift.employee_id}:${shift.shift_date}`;
    index.set(key, [...(index.get(key) || []), shift]);
  }
  return index;
}

export function rosterDayTotals(shifts: RosterShift[], employeeIds: string[], date: Date) {
  const ids = new Set(employeeIds);
  const dayShifts = shifts.filter(shift => shift.shift_date === format(date, 'yyyy-MM-dd') && ids.has(shift.employee_id));
  const working = new Set(dayShifts.map(shift => shift.employee_id)).size;
  return { working, unassigned: ids.size - working, hours: dayShifts.reduce((sum, shift) => sum + spanHours(shift.start_time, shift.end_time, shift.break_duration || 0), 0) };
}