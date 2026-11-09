import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe.skipIf(process.env.RUN_PAYROLL_PERSISTENCE_TESTS !== '1')('deployed payroll persistence boundary', () => {
  const { rows } = JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json', "SELECT pg_get_functiondef(p.oid) AS definition, has_function_privilege('anon',p.oid,'EXECUTE') AS anon, has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated, has_function_privilege('service_role',p.oid,'EXECUTE') AS service FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='save_generated_payroll'"], { encoding: 'utf8' }));
  const rpc = rows[0];
  it('approved and paid rows are excluded inside the atomic conflict update', () => {
    expect(rpc.definition).toContain('ON CONFLICT (employee_id, month, year) DO UPDATE');
    expect(rpc.definition).toContain("WHERE current_payroll.status NOT IN ('approved', 'paid')");
  });
  it('skips pension writes when the payroll write was skipped', () => {
    expect(rpc.definition.indexOf('IF saved_id IS NULL THEN RETURN false')).toBeGreaterThan(0);
    expect(rpc.definition.indexOf('INSERT INTO public.pension_payments')).toBeGreaterThan(rpc.definition.indexOf('IF saved_id IS NULL THEN RETURN false'));
  });
  it('only the verified service role can invoke persistence', () => {
    expect(rpc).toMatchObject({ anon: false, authenticated: false, service: true });
    expect(rpc.definition).toContain("coalesce(auth.role(), '') <> 'service_role'");
  });
});