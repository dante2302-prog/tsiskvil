import { describe, expect, it, vi } from 'vitest';

import { assertTargetAllowed, assertRegistrationAllowed, accountErrorResponse } from '../../supabase/functions/_shared/accountManagement';

describe('account-management privilege boundaries', () => {
  it.each(['admin', 'hr_manager'])('HR cannot act on a target holding %s', role => {
    expect(() => assertTargetAllowed(['employee', 'hr_manager'], ['employee', role])).toThrow('Protected target');
  });
  it('checks every target role in a mixed deletion batch', () => {
    expect(() => assertTargetAllowed(['hr_manager'], ['employee', 'department_manager', 'hr_manager'])).toThrow();
  });
  it.each(['admin', 'hr_manager'])('admin can act on a %s target', role => {
    expect(() => assertTargetAllowed(['employee', 'admin'], [role])).not.toThrow();
  });
  it.each(['employee', 'department_manager'])('HR can act on an ordinary %s target', role => {
    expect(() => assertTargetAllowed(['hr_manager'], [role])).not.toThrow();
  });
  it.each(['admin', 'hr_manager', 'custom_privileged'])('HR cannot register role %s', role => {
    expect(() => assertRegistrationAllowed(['hr_manager'], role)).toThrow('Protected role');
  });
  it.each(['employee', 'department_manager'])('HR can register %s', role => {
    expect(() => assertRegistrationAllowed(['hr_manager'], role)).not.toThrow();
  });
  it.each(['admin', 'hr_manager', 'department_manager', 'employee'])('admin can register %s', role => {
    expect(() => assertRegistrationAllowed(['admin'], role)).not.toThrow();
  });
  it('masks technical errors rather than returning internal details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = accountErrorResponse(new Error('private database detail'), {});
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'მოთხოვნის დამუშავება ვერ მოხერხდა' });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it('returns 403 for protected targets without exposing details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      assertTargetAllowed(['hr_manager'], ['admin']);
      throw new Error('guard did not reject');
    } catch (error) {
      const response = accountErrorResponse(error, {});
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: 'წვდომა შეზღუდულია' });
    } finally { log.mockRestore(); }
  });
});