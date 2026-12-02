import { describe, expect, test } from 'vitest';
import { indexRosterShifts, moveRosterPeriod, rosterDays, rosterDayTotals, rosterShiftTemplates, rosterTemplateTimes } from './rosterMatrix';

describe('Roster periods', () => {
  test('one week contains seven Monday-to-Sunday days', () => {
    const days = rosterDays(new Date(2026, 11, 2), 'week');
    expect(days).toHaveLength(7);
    expect(days[0].getDay()).toBe(1);
    expect(days[6].getDay()).toBe(0);
  });
  test('two weeks span fourteen days, including month boundaries', () => {
    const days = rosterDays(new Date(2026, 10, 30), 'fortnight');
    expect(days).toHaveLength(14);
    expect(days[13].getMonth()).toBe(11);
  });
  test('month uses actual calendar length', () => {
    expect(rosterDays(new Date(2027, 1, 4), 'month')).toHaveLength(28);
    expect(rosterDays(new Date(2026, 11, 4), 'month')).toHaveLength(31);
  });
  test('navigation advances exactly the selected period', () => {
    expect(moveRosterPeriod(new Date(2026, 11, 2), 'fortnight', 1).getDate()).toBe(16);
    expect(moveRosterPeriod(new Date(2026, 11, 31), 'month', 1).getMonth()).toBe(0);
    expect(moveRosterPeriod(new Date(2026, 11, 2), 'week', -1).getDate()).toBe(25);
  });
});

describe('Roster existing data rules', () => {
  const template = { id: 't', name: 'Administration', start_time: '09:00', end_time: '18:00', break_duration: 60, work_days: ['monday', 'friday'], day_schedules: { friday: { start: '09:00', end: '13:00', break: 0 } } };
  test('template respects individual Friday times', () => {
    expect(rosterTemplateTimes(template, new Date(2026, 11, 4))).toEqual({ start_time: '09:00', end_time: '13:00', break_duration: 0 });
  });
  test('template does not assign a working shift on its day off', () => {
    expect(rosterTemplateTimes(template, new Date(2026, 11, 6))).toBeNull();
  });
  const shifts = [
    { id: 'a', employee_id: '1', shift_date: '2026-12-02', shift_name: null, start_time: '08:00', end_time: '12:00', break_duration: 0, notes: null },
    { id: 'b', employee_id: '1', shift_date: '2026-12-02', shift_name: null, start_time: '14:00', end_time: '18:00', break_duration: 0, notes: null },
    { id: 'c', employee_id: '2', shift_date: '2026-12-02', shift_name: null, start_time: '22:00', end_time: '06:00', break_duration: 60, notes: null },
    { id: 'd', employee_id: 'hidden', shift_date: '2026-12-02', shift_name: null, start_time: '09:00', end_time: '18:00', break_duration: 60, notes: null },
  ];
  test('daily totals count people once, scope to visible employees and deduct overnight breaks', () => {
    expect(rosterDayTotals(shifts, ['1', '2', '3'], new Date(2026, 11, 2))).toEqual({ working: 2, unassigned: 1, hours: 15 });
  });
  test('cell index preserves multiple shifts without silently replacing them', () => {
    expect(indexRosterShifts(shifts).get('1:2026-12-02')?.map(shift => shift.id)).toEqual(['a', 'b']);
  });
});

describe('Roster template picker scope', () => {
  const rows = [
    { id: 'full', name: 'Administration', schedule_category: 'full' },
    { id: 'day', name: 'Day shift', schedule_category: 'shifts' },
    { id: 'night', name: 'Night shift', schedule_category: 'shifts' },
    { id: 'legacy', name: 'Legacy', schedule_category: null },
  ];
  test('only shift-category schedules reach the cell editor', () => {
    expect(rosterShiftTemplates(rows).map(row => row.id)).toEqual(['day', 'night']);
  });
});