import { describe, expect, it } from 'vitest';
import { buildEmployeeReminderNotifications } from '../../supabase/functions/_shared/employeeReminderNotifications';

const reminder = {
  id: 'reminder-1',
  employee_id: 'employee-1',
  title: 'ხელშეკრულების განახლება',
  description: 'დაუკავშირდით HR-ს',
  remind_at: '2026-11-18T09:00:00.000Z',
  created_by: 'hr-user',
  employees: { full_name: 'გიორგი ბერიძე', user_id: 'employee-user' },
};

describe('employee reminder notifications', () => {
  it('notifies the creator and linked employee once each', () => {
    const result = buildEmployeeReminderNotifications([reminder]);
    expect(result.rows.map((row) => row.user_id)).toEqual(['hr-user', 'employee-user']);
    expect(result.rows.map((row) => row.link)).toEqual([
      '/employees/employee-1?tab=reminders',
      '/employee-profile#reminders',
    ]);
    expect(result.notifiedReminderIds).toEqual(['reminder-1']);
  });

  it('does not duplicate a recipient when the creator is the employee', () => {
    const result = buildEmployeeReminderNotifications([
      { ...reminder, created_by: 'employee-user' },
    ]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].user_id).toBe('employee-user');
  });

  it('leaves unlinked reminders unsent instead of broadcasting them', () => {
    const result = buildEmployeeReminderNotifications([
      { ...reminder, created_by: null, employees: { full_name: 'უსაფრთხო ტესტი', user_id: null } },
    ]);
    expect(result.rows).toEqual([]);
    expect(result.notifiedReminderIds).toEqual([]);
  });

  it('uses the due timestamp in the dedupe key so a rescheduled reminder can notify again', () => {
    const first = buildEmployeeReminderNotifications([reminder]);
    const moved = buildEmployeeReminderNotifications([{ ...reminder, remind_at: '2026-11-20T09:00:00.000Z' }]);
    expect(first.rows[0].dedupe_key).not.toBe(moved.rows[0].dedupe_key);
  });
});
