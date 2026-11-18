import { describe, expect, it } from 'vitest';
import { defaultReminderDateTime, getReminderTiming } from './employeeReminders';

describe('employee reminder timing', () => {
  const now = new Date('2026-11-18T12:00:00');

  it('marks a reminder before today as overdue', () => {
    expect(getReminderTiming({ remind_at: '2026-11-17T23:59:00', status: 'pending' }, now)).toBe('overdue');
  });

  it('marks any open reminder today as due today, including a later hour', () => {
    expect(getReminderTiming({ remind_at: '2026-11-18T08:00:00', status: 'pending' }, now)).toBe('due_today');
    expect(getReminderTiming({ remind_at: '2026-11-18T17:00:00', status: 'pending' }, now)).toBe('due_today');
  });

  it('marks future and final states without treating them as overdue', () => {
    expect(getReminderTiming({ remind_at: '2026-11-19T09:00:00', status: 'pending' }, now)).toBe('upcoming');
    expect(getReminderTiming({ remind_at: '2026-11-17T09:00:00', status: 'completed' }, now)).toBe('completed');
    expect(getReminderTiming({ remind_at: '2026-11-17T09:00:00', status: 'cancelled' }, now)).toBe('cancelled');
  });

  it('uses a local datetime-local value rounded to the next hour', () => {
    const value = defaultReminderDateTime(new Date('2026-11-18T12:25:00'));
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:00$/);
    expect(value.endsWith(':00')).toBe(true);
  });
});
