export const duplicateEmployeeCode = 'employee_already_exists';

export async function employeeAlreadyExists(
  email: string,
  personalId: string | undefined,
  lookup: (field: 'email' | 'personal_id', value: string) => Promise<boolean>,
): Promise<boolean> {
  if (await lookup('email', email)) return true;
  const id = personalId?.trim();
  return id ? await lookup('personal_id', id) : false;
}

export function duplicateEmployeeResponse(headers: Record<string, string>): Response {
  return new Response(JSON.stringify({
    code: duplicateEmployeeCode,
    error: 'An employee with this email or personal ID already exists',
  }), { status: 409, headers: { ...headers, 'Content-Type': 'application/json' } });
}