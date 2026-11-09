import { describe, expect, it, vi } from 'vitest';
import { employeeAlreadyExists, duplicateEmployeeResponse } from '../../supabase/functions/register-employee/duplicates';

describe('non-destructive employee registration', () => {
  it('rejects an existing email', async () => {
    const lookup = vi.fn().mockResolvedValue(true);
    expect(await employeeAlreadyExists('existing@example.test', '12345678901', lookup)).toBe(true);
    expect(lookup.mock.calls).toEqual([['email', 'existing@example.test']]);
  });
  it('rejects an existing personal ID even with a new email', async () => {
    const lookup = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    expect(await employeeAlreadyExists('new@example.test', '12345678901', lookup)).toBe(true);
    expect(lookup.mock.calls).toEqual([['email', 'new@example.test'], ['personal_id', '12345678901']]);
  });
  it('allows a new employee without treating shared phones as duplicates', async () => {
    const lookup = vi.fn().mockResolvedValue(false);
    expect(await employeeAlreadyExists('new@example.test', undefined, lookup)).toBe(false);
    expect(lookup.mock.calls).toEqual([['email', 'new@example.test']]);
  });
  it('fails closed if a duplicate lookup fails', async () => {
    const lookup = vi.fn().mockRejectedValue(new Error('lookup failed'));
    await expect(employeeAlreadyExists('new@example.test', undefined, lookup)).rejects.toThrow('lookup failed');
  });
  it('returns HTTP 409 and a recognizable conflict code', async () => {
    const response = duplicateEmployeeResponse({});
    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe('employee_already_exists');
  });
});