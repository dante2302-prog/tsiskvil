import { describe, it, expect } from 'vitest';
import { countWorkingDays, requestedLeaveDays, availableLeaveDays, matchEmployeeByName, leaveSymbol } from './leaveBalance';

describe('leave balance rules', () => {
  it('paid leave counts only working days', () => {
    // 2026-11-16 Mon .. 2026-11-22 Sun
    expect(requestedLeaveDays('paid', '2026-11-16', '2026-11-22')).toBe(5);
    expect(countWorkingDays('2026-11-21', '2026-11-22')).toBe(0);
  });
  it('unpaid leave counts calendar days', () => {
    expect(requestedLeaveDays('unpaid', '2026-11-16', '2026-11-22')).toBe(7);
  });
  it('subtracts only approved/pending requests created after import', () => {
    const bal = { remaining_days: 10, unpaid_remaining_days: 15, imported_at: '2026-06-01T00:00:00Z' };
    const reqs = [
      { leave_type: 'paid', start_date: '2026-03-02', end_date: '2026-03-06', status: 'approved', created_at: '2026-02-01T00:00:00Z' },
      { leave_type: 'paid', start_date: '2026-11-16', end_date: '2026-11-19', status: 'pending', created_at: '2026-11-01T00:00:00Z' },
      { leave_type: 'paid', start_date: '2026-12-01', end_date: '2026-12-01', status: 'rejected', created_at: '2026-11-02T00:00:00Z' },
    ];
    expect(availableLeaveDays('paid', bal, reqs, 2026)).toBe(6);
  });
  it('defaults to 24-day quota without imported balance', () => {
    expect(availableLeaveDays('paid', null, [], 2026)).toBe(24);
  });
  it('matches names in either order and with initials', () => {
    const emps = [{ id: '1', full_name: 'გიორგი ბერიძე' }, { id: '2', full_name: 'ნინო კაპანაძე' }];
    expect(matchEmployeeByName('ბერიძე გიორგი', emps)?.id).toBe('1');
    expect(matchEmployeeByName('გ. ბერიძე', emps)?.id).toBe('1');
    expect(matchEmployeeByName('ლაშა ბერიძე', emps)).toBeNull();
  });
  it('uses official T-13 symbols', () => {
    expect([leaveSymbol('paid'), leaveSymbol('unpaid'), leaveSymbol('sick')]).toEqual(['შვ', 'უხ', 'ბ']);
  });
});
