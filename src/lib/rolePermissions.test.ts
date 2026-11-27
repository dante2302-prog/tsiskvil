import { describe, it, expect } from 'vitest';
import { ALL_PERMISSIONS, builtInRoleHas, EMPLOYEE_FEATURES } from './rolePermissions';
describe('built-in role access', () => {
  it('admin has every feature', () => { expect(ALL_PERMISSIONS.every(p => builtInRoleHas('admin', p.key))).toBe(true); });
  it('employee matches portal whitelist only', () => {
    expect(ALL_PERMISSIONS.filter(p => builtInRoleHas('employee', p.key)).map(p => p.key).sort()).toEqual([...EMPLOYEE_FEATURES].sort());
  });
});
