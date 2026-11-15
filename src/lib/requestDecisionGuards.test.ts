import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const query = (sql: string) => JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json', sql], { encoding: 'utf8' })).rows;

// Opt-in read-only checks of deployed definitions and their actual SQL predicates.
describe.skipIf(process.env.RUN_REQUEST_GUARD_TESTS !== '1')('deployed request decision guards', () => {
  const rows = query("SELECT p.proname, pg_get_functiondef(p.oid) AS definition, p.prosecdef, p.proconfig, has_function_privilege('anon',p.oid,'EXECUTE') AS anon, has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('prevent_request_self_approval','prevent_modify_finalized_overtime','is_manager_of_employee')");
  const self = rows.find((r: { proname: string }) => r.proname === 'prevent_request_self_approval');
  const finalized = rows.find((r: { proname: string }) => r.proname === 'prevent_modify_finalized_overtime');

  it('rejects own approval through either request ownership or linked employee, without role exemptions', () => {
    const match = self.definition.match(/IF ([\s\S]*?) THEN/);
    expect(match).not.toBeNull();
    if (!match) throw new Error('Self-approval predicate missing');
    const predicate = match[1]
      .replace(/EXISTS \([\s\S]*?\n\s*\)/, 'linked_self')
      .replaceAll('auth.uid()', 'actor').replaceAll('NEW.status', 'new_status')
      .replaceAll('OLD.status', 'old_status').replaceAll('NEW.user_id', 'owner');
    const cases = query(`SELECT label, (${predicate}) AS blocked FROM (VALUES
      ('own_request', 'pending', 'approved', true, false),
      ('linked_employee', 'pending', 'approved', false, true),
      ('other_employee', 'pending', 'approved', false, false),
      ('unchanged_approved', 'approved', 'approved', true, true),
      ('own_rejection', 'pending', 'rejected', true, true)
    ) AS c(label,old_status,new_status,own_request,linked_self)
    CROSS JOIN LATERAL (SELECT '00000000-0000-0000-0000-000000000001'::uuid AS actor,
      CASE WHEN own_request THEN '00000000-0000-0000-0000-000000000001'::uuid ELSE '00000000-0000-0000-0000-000000000002'::uuid END AS owner) AS ids`);
    expect(cases).toEqual([
      { label: 'own_request', blocked: true }, { label: 'linked_employee', blocked: true },
      { label: 'other_employee', blocked: false }, { label: 'unchanged_approved', blocked: false },
      { label: 'own_rejection', blocked: false },
    ]);
    expect(self.definition).not.toContain('has_role');
    expect(self.definition).toContain("USING ERRCODE = '42501'");
  });

  it('blocks finalized overtime changes including reopening and deletion for nonprivileged actors', () => {
    const match = finalized.definition.match(/IF (TG_OP IN [\s\S]*?) THEN/);
    expect(match).not.toBeNull();
    if (!match) throw new Error('Finalized predicate missing');
    const predicate = match[1].replaceAll('TG_OP', 'operation').replaceAll('OLD.status', 'old_status');
    expect(query(`SELECT label, (${predicate}) AS blocked FROM (VALUES
      ('approved_hours_edit','UPDATE','approved'),
      ('approved_to_pending','UPDATE','approved'),
      ('rejected_dates_edit','UPDATE','rejected'),
      ('approved_delete','DELETE','approved'),
      ('rejected_delete','DELETE','rejected'),
      ('pending_edit','UPDATE','pending')
    ) AS c(label,operation,old_status)`)).toEqual([
      { label: 'approved_hours_edit', blocked: true }, { label: 'approved_to_pending', blocked: true },
      { label: 'rejected_dates_edit', blocked: true }, { label: 'approved_delete', blocked: true },
      { label: 'rejected_delete', blocked: true }, { label: 'pending_edit', blocked: false },
    ]);
    expect(finalized.definition).toContain("public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')");
    expect(finalized.definition.indexOf('IF is_privileged THEN')).toBeLessThan(finalized.definition.indexOf('IF TG_OP IN'));
    expect(finalized.definition).toContain('RETURN COALESCE(NEW, OLD);');
  });

  it('attaches self-approval to both requests and finalization to overtime update/delete', () => {
    const triggers = query("SELECT c.relname,t.tgname,pg_get_triggerdef(t.oid) AS definition FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND t.tgname IN ('trg_prevent_request_self_approval','trg_prevent_modify_finalized_overtime') ORDER BY c.relname,t.tgname");
    expect(triggers).toHaveLength(4);
    expect(triggers.filter((t: { tgname: string }) => t.tgname === 'trg_prevent_request_self_approval').map((t: { relname: string }) => t.relname)).toEqual(['business_trip_requests','leave_requests','overtime_requests']);
    expect(triggers.find((t: { tgname: string }) => t.tgname === 'trg_prevent_modify_finalized_overtime').definition).toContain('BEFORE DELETE OR UPDATE ON public.overtime_requests');
  });

  it('restricts trigger functions and keeps the manager helper unchanged', () => {
    for (const guard of [self, finalized]) {
      expect(guard).toMatchObject({ prosecdef: true, anon: false, authenticated: false });
      expect(guard.proconfig).toContain('search_path=public');
    }
    expect(rows.find((r: { proname: string }) => r.proname === 'is_manager_of_employee').definition).toContain('WHERE mgr.email = (SELECT email FROM auth.users WHERE id = _user_id)');
  });
});