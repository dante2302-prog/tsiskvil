import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Read-only deployed-definition regression checks; never alter real payroll.
describe.skipIf(process.env.RUN_PAYROLL_GUARD_TESTS !== '1')('deployed payroll guards', () => {
  const { rows } = JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json',
    "SELECT p.proname, pg_get_functiondef(p.oid) AS definition, p.prosecdef, p.proconfig, has_function_privilege('anon',p.oid,'EXECUTE') AS anon, has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('payroll_guard','payroll_insert_guard')"], { encoding: 'utf8' }));
  const guard = rows.find((row: { proname: string }) => row.proname === 'payroll_guard');
  const insert = rows.find((row: { proname: string }) => row.proname === 'payroll_insert_guard');

  it('rejects own approval/payment using employees.user_id without an admin exemption', () => {
    expect(guard.definition).toContain("NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved','paid')");
    expect(guard.definition).toContain('AND EXISTS (SELECT 1 FROM public.employees WHERE id = NEW.employee_id AND user_id = auth.uid()) THEN');
    expect(guard.definition).toContain("RAISE EXCEPTION 'Self-approval of payroll is not allowed' USING ERRCODE = '42501'");
    const selfRule = guard.definition.slice(guard.definition.indexOf("IF NEW.status IS DISTINCT FROM OLD.status"), guard.definition.indexOf("IF OLD.status IN ('approved','paid') AND NOT _reopen"));
    expect(selfRule).not.toContain('_priv');
    expect(selfRule).not.toContain('has_role');
  });
  it('rejects pending-to-paid for user sessions while preserving service and reopen paths', () => {
    const paymentRule = guard.definition.match(/IF (auth\.uid\(\) IS NOT NULL AND NEW\.status = 'paid'[\s\S]*?) THEN\s+RAISE EXCEPTION 'Payroll must be approved before payment' USING ERRCODE = '42501';/);
    expect(paymentRule).not.toBeNull();
    if (!paymentRule) throw new Error('Payment sequencing rule missing');
    // Evaluate the deployed SQL predicate read-only; no payroll rows are written.
    const predicate = paymentRule[1]
      .replaceAll('auth.uid()', 'actor')
      .replaceAll('NEW.status', 'new_status')
      .replaceAll('OLD.status', 'old_status');
    const { rows: cases } = JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json',
      `SELECT label, (${predicate}) AS rejected FROM (VALUES
        ('pending_to_paid', '00000000-0000-0000-0000-000000000001'::uuid, 'pending', 'paid'),
        ('approved_to_paid', '00000000-0000-0000-0000-000000000001'::uuid, 'approved', 'paid'),
        ('service_pending_to_paid', NULL::uuid, 'pending', 'paid'),
        ('reopen_paid_to_pending', '00000000-0000-0000-0000-000000000001'::uuid, 'paid', 'pending')
      ) AS inputs(label, actor, old_status, new_status)`], { encoding: 'utf8' }));
    expect(cases).toEqual([
      { label: 'pending_to_paid', rejected: true },
      { label: 'approved_to_paid', rejected: false },
      { label: 'service_pending_to_paid', rejected: false },
      { label: 'reopen_paid_to_pending', rejected: false },
    ]);
    expect(guard.definition).toContain("IF OLD.status IN ('approved','paid') AND NOT _reopen THEN");
  });
  it('clears user finalization fields and rejects approved/paid inserts', () => {
    expect(insert.definition).toContain('IF auth.uid() IS NOT NULL THEN');
    expect(insert.definition).toContain("IF NEW.status IN ('approved', 'paid') THEN");
    for (const column of ['approved_by', 'approved_at', 'paid_at']) {
      expect(insert.definition).toContain(`NEW.${column} := NULL;`);
    }
    expect(insert).toMatchObject({ prosecdef: true, anon: false, authenticated: false });
    expect(insert.proconfig).toContain('search_path=public');
  });
  it('preserves the existing approved-to-paid transition', () => {
    expect(guard.definition).toContain("OLD.status = 'approved' AND NEW.status = 'paid' AND _priv");
    expect(guard.definition).toContain('NEW.approved_by := OLD.approved_by;');
    expect(guard.definition).toContain('NEW.approved_at := OLD.approved_at;');
  });
});
