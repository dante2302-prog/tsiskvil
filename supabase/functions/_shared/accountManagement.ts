export class AccountPermissionError extends Error {
  readonly status = 403;
}

export function assertTargetAllowed(callerRoles: string[], targetRoles: string[]): void {
  if (!callerRoles.includes('admin') && targetRoles.some(role => role === 'admin' || role === 'hr_manager')) {
    throw new AccountPermissionError('Protected target');
  }
}

export function assertRegistrationAllowed(callerRoles: string[], role: string): void {
  if (!callerRoles.includes('admin') && !['employee', 'department_manager'].includes(role)) {
    throw new AccountPermissionError('Protected role');
  }
}

export function accountErrorResponse(error: unknown, cors: Record<string, string>): Response {
  console.error('Account management request failed:', error);
  const status = error instanceof Error && 'status' in error && (error.status === 401 || error.status === 403) ? error.status : 500;
  return new Response(JSON.stringify({ error: status === 403 ? 'წვდომა შეზღუდულია' : 'მოთხოვნის დამუშავება ვერ მოხერხდა' }), {
    status, headers: { ...cors, 'Content-Type': 'application/json' },
  });
}