export type OvertimeDecisionRow = {
  status: string;
  user_id: string;
  employee_id: string;
  manager_decision: string | null;
  manager_reviewed_by: string | null;
  manager_reviewed_at: string | null;
};

export function overtimeDecisionAccess(role: string | null, actor: string | undefined, employeeId: string | undefined, row: OvertimeDecisionRow) {
  const own = !actor || row.user_id === actor || row.employee_id === employeeId;
  const pending = row.status === 'pending' && !own;
  const reviewed = ['confirmed', 'rejected'].includes(row.manager_decision ?? '') && Boolean(row.manager_reviewed_by && row.manager_reviewed_at);
  return {
    recommend: pending && role === 'department_manager',
    finalize: pending && reviewed && (role === 'admin' || role === 'hr_manager'),
  };
}