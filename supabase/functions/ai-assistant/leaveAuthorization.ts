export function canDecideLeave(input: {
  userId: string; role: string; applicantUserId: string | null;
  callerEmployeeId: string | null; applicantEmployeeId: string;
  managesDepartment: boolean; status: string; decision: unknown;
}) {
  if (input.decision !== 'approved' && input.decision !== 'rejected') return false;
  if (input.status !== 'pending' || input.applicantUserId === input.userId || input.callerEmployeeId === input.applicantEmployeeId) return false;
  if (input.role === 'admin' || input.role === 'hr_manager') return true;
  return input.role === 'department_manager' && input.managesDepartment;
}