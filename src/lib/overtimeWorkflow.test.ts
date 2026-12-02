import { describe, it, expect } from 'vitest';
import { overtimeDecisionAccess, type OvertimeDecisionRow } from './overtimeWorkflow';

const row: OvertimeDecisionRow = { status: 'pending', user_id: 'employee-user', employee_id: 'employee', manager_decision: null, manager_reviewed_by: null, manager_reviewed_at: null };
const reviewed = { ...row, manager_decision: 'confirmed', manager_reviewed_by: 'manager', manager_reviewed_at: '2026-12-02T11:35:00Z' };
describe('two-stage overtime approval', () => {
  it('manager recommends but cannot finalize', () => expect(overtimeDecisionAccess('department_manager', 'manager', 'manager-employee', reviewed)).toEqual({ recommend: true, finalize: false }));
  it('HR cannot finalize before review', () => expect(overtimeDecisionAccess('hr_manager', 'hr', 'hr-employee', row).finalize).toBe(false));
  it('admin cannot finalize before review', () => expect(overtimeDecisionAccess('admin', 'admin', 'admin-employee', row).finalize).toBe(false));
  it('HR can finalize after review', () => expect(overtimeDecisionAccess('hr_manager', 'hr', 'hr-employee', reviewed)).toEqual({ recommend: false, finalize: true }));
  it('admin can finalize a manager rejection', () => expect(overtimeDecisionAccess('admin', 'admin', 'admin-employee', { ...reviewed, manager_decision: 'rejected' }).finalize).toBe(true));
  it('admin cannot decide own employee request', () => expect(overtimeDecisionAccess('admin', 'admin', 'employee', reviewed).finalize).toBe(false));
  it('manager cannot review own request', () => expect(overtimeDecisionAccess('department_manager', 'employee-user', 'other', row).recommend).toBe(false));
  it('employees cannot decide', () => expect(overtimeDecisionAccess('employee', 'other', 'other', reviewed)).toEqual({ recommend: false, finalize: false }));
  it('finalized requests cannot be decided', () => expect(overtimeDecisionAccess('admin', 'admin', 'other', { ...reviewed, status: 'approved' }).finalize).toBe(false));
  it('incomplete reviewer metadata does not unlock final decision', () => expect(overtimeDecisionAccess('admin', 'admin', 'other', { ...reviewed, manager_reviewed_by: null }).finalize).toBe(false));
});