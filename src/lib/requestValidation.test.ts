import { describe, expect, it } from 'vitest';
import { passwordResetRequestSchema } from '../../supabase/functions/password-reset/validation';
import { registerEmployeeRequestSchema } from '../../supabase/functions/register-employee/validation';

describe('password reset request validation', () => {
  it('accepts a trimmed valid email', () => expect(passwordResetRequestSchema.parse({ email: ' person@example.test ' }).email).toBe('person@example.test'));
  it('rejects malformed email', () => expect(passwordResetRequestSchema.safeParse({ email: 'invalid' }).success).toBe(false));
  it('rejects oversized login URLs', () => expect(passwordResetRequestSchema.safeParse({ email: 'person@example.test', loginUrl: 'https://example.test/' + 'x'.repeat(500) }).success).toBe(false));
  it('rejects non-string request fields', () => expect(passwordResetRequestSchema.safeParse({ email: 123 }).success).toBe(false));
});
const valid = { email: 'person@example.test', fullName: 'Test Person', role: 'employee', createdBy: '00000000-0000-4000-8000-000000000001' };
describe('employee registration request validation', () => {
  it('preserves optional-password registration', () => expect(registerEmployeeRequestSchema.safeParse(valid).success).toBe(true));
  it('rejects invalid role', () => expect(registerEmployeeRequestSchema.safeParse({ ...valid, role: 'superadmin' }).success).toBe(false));
  it('rejects malformed email', () => expect(registerEmployeeRequestSchema.safeParse({ ...valid, email: 'bad' }).success).toBe(false));
  it('rejects missing names', () => expect(registerEmployeeRequestSchema.safeParse({ ...valid, fullName: '' }).success).toBe(false));
  it('rejects malformed actor IDs', () => expect(registerEmployeeRequestSchema.safeParse({ ...valid, createdBy: 'invalid' }).success).toBe(false));
  it('rejects oversized strings', () => expect(registerEmployeeRequestSchema.safeParse({ ...valid, fullName: 'x'.repeat(256) }).success).toBe(false));
});