import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const canonical = readFileSync('drizzle/migrations/0051_setup_state_from_real_admins.sql', 'utf8');
const latest = readFileSync('drizzle/migrations/0052_sync_first_run_setup.sql', 'utf8');
const query = (sql: string) => JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json', sql], { encoding: 'utf8' })).rows;

describe('first-run migration parity', () => {
  it('reapplies identical setup rules without changing their behavior', () => {
    const normalize = (sql: string) => sql.trim().replace(/\s+/g, ' ');
    expect(normalize(latest)).toBe(normalize(canonical));
  });
});

describe.skipIf(process.env.RUN_SETUP_GUARD_TESTS !== '1')('read-only deployed first-run rules', () => {
  const [rules] = query("SELECT pg_get_functiondef('public.has_any_admin()'::regprocedure) AS definition, has_function_privilege('anon','public.has_any_admin()','EXECUTE') AS anon_check, has_function_privilege('anon','public.bootstrap_admin_role(uuid)','EXECUTE') AS anon_bootstrap, has_function_privilege('authenticated','public.bootstrap_admin_role(uuid)','EXECUTE') AS authenticated_bootstrap, has_function_privilege('service_role','public.bootstrap_admin_role(uuid)','EXECUTE') AS service_bootstrap");
  const body = rules.definition.split('$function$')[1]?.trim().replace(/;$/, '');
  if (!body) throw new Error('Setup check body missing');
  const predicate = body.replace(/public\.user_roles/g, 'instance_roles').replace(/auth\.users/g, 'instance_users');

  it('opens setup in an empty instance', () => {
    expect(query(`WITH instance_roles AS (SELECT NULL::uuid AS user_id, NULL::text AS role WHERE false), instance_users AS (SELECT NULL::uuid AS id WHERE false) ${predicate}`)).toEqual([{ exists: false }]);
  });
  it('closes setup when an instance has its own real admin', () => {
    expect(query(`WITH instance_roles AS (SELECT '00000000-0000-0000-0000-000000000001'::uuid AS user_id, 'admin'::text AS role), instance_users AS (SELECT '00000000-0000-0000-0000-000000000001'::uuid AS id) ${predicate}`)).toEqual([{ exists: true }]);
  });
  it('does not count an orphaned administrator role', () => {
    expect(query(`WITH instance_roles AS (SELECT '00000000-0000-0000-0000-000000000001'::uuid AS user_id, 'admin'::text AS role), instance_users AS (SELECT NULL::uuid AS id WHERE false) ${predicate}`)).toEqual([{ exists: false }]);
  });
  it('allows the public boolean check but restricts admin creation to service', () => {
    expect(rules).toMatchObject({ anon_check: true, anon_bootstrap: false, authenticated_bootstrap: false, service_bootstrap: true });
  });
});