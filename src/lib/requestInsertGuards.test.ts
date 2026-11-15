import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const query = (sql: string) => JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json', sql], { encoding: 'utf8' })).rows;

// Read-only deployed SQL regression checks; these do not insert staff requests.
describe.skipIf(process.env.RUN_REQUEST_GUARD_TESTS !== '1')('deployed request insert guard', () => {
  const [guard] = query("SELECT pg_get_functiondef(p.oid) AS definition,p.prosecdef,p.proconfig,has_function_privilege('anon',p.oid,'EXECUTE') AS anon,has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='guard_request_insert'");
  const definition: string = guard.definition;
  const permission = definition.match(/IF NOT \(([\s\S]*?)\) THEN/);
  if (!permission) throw new Error('Request insert permission predicate missing');
  const predicate = permission[1]
    .replace(/public\.has_role\(actor, 'admin'\)/g, 'is_admin')
    .replace(/public\.has_role\(actor, 'hr_manager'\)/g, 'is_hr')
    .replace(/public\.has_role\(actor, 'department_manager'\)/g, 'is_manager')
    .replace(/EXISTS \([\s\S]*?\)/g, (match) => match.includes('JOIN') ? 'own_team' : 'own_employee')
    .replace(/TG_TABLE_NAME/g, 'request_table');

  const cases = [
    ['other employee rejected', 'leave_requests', false, false, false, false, false, false],
    ['other employee overtime rejected', 'overtime_requests', false, false, false, false, false, false],
    ['normal employee leave allowed', 'leave_requests', false, false, false, true, false, true],
    ['normal employee overtime allowed', 'overtime_requests', false, false, false, true, false, true],
    ['admin request allowed', 'leave_requests', true, false, false, false, false, true],
    ['HR request allowed', 'overtime_requests', false, true, false, false, false, true],
    ['manager own team overtime allowed', 'overtime_requests', false, false, true, false, true, true],
    ['manager outside team rejected', 'overtime_requests', false, false, true, false, false, false],
    ['manager other employee leave rejected', 'leave_requests', false, false, true, false, true, false],
    ['team relationship without manager role rejected', 'overtime_requests', false, false, false, false, true, false],
  ] as const;

  it.each(cases)('%s', (_label, table, admin, hr, manager, own, team, allowed) => {
    const [result] = query(`SELECT (${predicate}) AS allowed FROM (SELECT '${table}'::text AS request_table,${admin} AS is_admin,${hr} AS is_hr,${manager} AS is_manager,${own} AS own_employee,${team} AS own_team) AS inputs`);
    expect(result.allowed).toBe(allowed);
  });

  it('forces supplied approved status to pending and clears approval metadata for user inserts', () => {
    const assignments = definition.match(/NEW\.status := 'pending';[\s\S]*?NEW\.approved_at := NULL;/)?.[0];
    expect(assignments).toBeDefined();
    if (!assignments) throw new Error('Normalization assignments missing');
    const expressions = assignments.split(';').filter((line) => line.trim()).map((line) => {
      const [target, value] = line.trim().split(' := ');
      return `${value} AS ${target.replace('NEW.', '')}`;
    });
    expect(query(`SELECT ${expressions.join(', ')} FROM (SELECT 'approved'::text AS supplied_status) AS input`)).toEqual([
      { status: 'pending', approved_by: null, approved_at: null },
    ]);
    expect(definition).toContain("USING ERRCODE = '42501'");
  });

  it('uses UUID-linked employee and department ownership without changing the manager helper', () => {
    expect(definition).toContain('e.id = NEW.employee_id AND e.user_id = actor');
    expect(definition).toContain('mgr.user_id = actor AND emp.id = NEW.employee_id');
    expect(definition).toContain('emp.department = d.name');
    expect(definition).not.toContain('is_manager_of_employee');
    expect(definition).not.toContain('email');
  });

  it('returns system inserts before normalization and restricts trigger execution', () => {
    expect(definition).toMatch(/IF actor IS NULL THEN\s+RETURN NEW;\s+END IF;/);
    expect(definition.indexOf('IF actor IS NULL THEN')).toBeLessThan(definition.indexOf("NEW.status := 'pending'"));
    expect(guard).toMatchObject({ prosecdef: true, anon: false, authenticated: false });
    expect(guard.proconfig).toContain('search_path=public');
  });

  it('guards both tables before attendance validation', () => {
    const triggers = query("SELECT c.relname,t.tgname,pg_get_triggerdef(t.oid) AS definition FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND t.tgname='a_request_insert_guard' ORDER BY c.relname");
    expect(triggers.map((t: { relname: string }) => t.relname)).toEqual(['leave_requests', 'overtime_requests']);
    for (const trigger of triggers) expect(trigger.definition).toContain(`BEFORE INSERT ON public.${trigger.relname}`);
    expect('a_request_insert_guard' < 'trg_overtime_vs_attendance').toBe(true);
  });
});