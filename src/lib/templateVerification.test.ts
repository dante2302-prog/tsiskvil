import { describe, expect, it } from 'vitest';
import { compareCatalog } from '../../scripts/verify-template.mjs';

const baseline = {
  tables: { employees: { rls: true } },
  policies: { 'public.employees.own': { qual: 'user_id = auth.uid()' } },
  functions: { 'set_ai_cache()': { authenticated: false, anon: false } },
  triggers: { 'public.employees.guard': { enabled: 'O' } },
  views: {},
};

describe('read-only template verification', () => {
  it('accepts unchanged safeguards', () => expect(compareCatalog(baseline, structuredClone(baseline))).toEqual([]));
  it('fails when employee RLS is disabled', () => {
    const actual = structuredClone(baseline);
    actual.tables.employees.rls = false;
    expect(compareCatalog(baseline, actual)).toContain('tables: employees — RLS disabled');
  });
  it('fails when a policy disappears', () => {
    const actual = structuredClone(baseline);
    delete actual.policies['public.employees.own'];
    expect(compareCatalog(baseline, actual)).toHaveLength(1);
  });
  it('fails when authenticated callers gain service-only RPC access', () => {
    const actual = structuredClone(baseline);
    actual.functions['set_ai_cache()'].authenticated = true;
    expect(compareCatalog(baseline, actual)).toHaveLength(1);
  });
  it('fails when the employee protection trigger is disabled', () => {
    const actual = structuredClone(baseline);
    actual.triggers['public.employees.guard'].enabled = 'D';
    expect(compareCatalog(baseline, actual)).toHaveLength(1);
  });
  it('does not treat an unavailable live catalog as success', () => {
    expect(compareCatalog(baseline, undefined)).toHaveLength(5);
  });
});