#!/usr/bin/env node
// Read-only template verification. Run inside a connected Lovable project:
// npm run verify:template
// No migration application, data access, repair, or baseline-refresh mode.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const catalogQuery = `SELECT jsonb_build_object(
 'tables', COALESCE((SELECT jsonb_object_agg(c.relname,jsonb_build_object(
   'rls',c.relrowsecurity,'forced',c.relforcerowsecurity,
   'grants',(SELECT jsonb_agg(jsonb_build_array(r,p,has_table_privilege(r,c.oid,p)) ORDER BY r,p)
      FROM unnest(ARRAY['anon','authenticated','service_role']) r
      CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) p)))
   FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='public' AND c.relkind IN ('r','p')),'{}'::jsonb),
 'policies', COALESCE((SELECT jsonb_object_agg(schemaname||'.'||tablename||'.'||policyname,
   jsonb_build_object('cmd',cmd,'roles',roles,'permissive',permissive,'qual',qual,'check',with_check))
   FROM pg_policies WHERE schemaname IN ('public','storage')),'{}'::jsonb),
 'functions', COALESCE((SELECT jsonb_object_agg(p.proname||'('||pg_get_function_identity_arguments(p.oid)||')',
   jsonb_build_object('definition',md5(pg_get_functiondef(p.oid)), 'definer',p.prosecdef,
   'anon',has_function_privilege('anon',p.oid,'EXECUTE'),
   'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),
   'service',has_function_privilege('service_role',p.oid,'EXECUTE')))
   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='public' AND p.prokind='f'),'{}'::jsonb),
 'triggers', COALESCE((SELECT jsonb_object_agg(n.nspname||'.'||c.relname||'.'||t.tgname,
   jsonb_build_object('definition',md5(pg_get_triggerdef(t.oid)),'enabled',t.tgenabled))
   FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
   JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace fn ON fn.oid=p.pronamespace
   WHERE NOT t.tgisinternal AND (n.nspname='public' OR fn.nspname='public')),'{}'::jsonb),
 'views', COALESCE((SELECT jsonb_object_agg(c.relname,jsonb_build_object(
   'definition',md5(pg_get_viewdef(c.oid)), 'options',c.reloptions,
   'anon',has_table_privilege('anon',c.oid,'SELECT'),
   'authenticated',has_table_privilege('authenticated',c.oid,'SELECT')))
   FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE n.nspname='public' AND c.relkind IN ('v','m')),'{}'::jsonb)
) AS snapshot`;

export function canonical(value) {
  if (Array.isArray(value)) return JSON.stringify(value.map(item => JSON.parse(canonical(item))));
  if (value && typeof value === 'object') {
    return JSON.stringify(Object.fromEntries(Object.keys(value).sort().map(key => [key, JSON.parse(canonical(value[key]))])));
  }
  return JSON.stringify(value);
}

export function compareCatalog(expected, actual) {
  const failures = [];
  for (const category of ['tables', 'policies', 'functions', 'triggers', 'views']) {
    if (!actual?.[category] || typeof actual[category] !== 'object') {
      failures.push(`${category}: verification unavailable`);
      continue;
    }
    for (const name of new Set([...Object.keys(expected[category]), ...Object.keys(actual[category])])) {
      if (canonical(expected[category][name]) !== canonical(actual[category][name])) {
        failures.push(`${category}: ${name} — missing, added or changed`);
      }
    }
  }
  for (const [name, table] of Object.entries(actual?.tables ?? {})) {
    if (table.rls !== true) failures.push(`tables: ${name} — RLS disabled`);
  }
  return failures;
}

export function sourceHashes() {
  const hashes = {};
  function walk(relative) {
    for (const entry of readdirSync(resolve(root, relative), { withFileTypes: true })) {
      const path = `${relative}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && /\.(sql|ts)$/.test(path)) {
        hashes[path] = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex');
      }
    }
  }
  // Includes every migration, edge handler/shared guard, and regression test.
  for (const directory of ['supabase/migrations', 'drizzle/migrations', 'supabase/functions']) walk(directory);
  for (const entry of readdirSync(resolve(root, 'src/lib'))) {
    if (entry.endsWith('.test.ts')) {
      const path = `src/lib/${entry}`;
      hashes[path] = createHash('sha256').update(readFileSync(resolve(root, path))).digest('hex');
    }
  }
  return hashes;
}

function main() {
  const failures = [];
  const baseline = JSON.parse(readFileSync(resolve(root, 'scripts/template-security-baseline.json'), 'utf8'));
  const actualSources = sourceHashes();
  for (const [path, hash] of Object.entries(baseline.sources)) {
    if (actualSources[path] !== hash) failures.push(`source: ${path} — missing or changed`);
  }
  try {
    const result = JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json', catalogQuery], {
      cwd: root, encoding: 'utf8', timeout: 60000, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
    }));
    failures.push(...compareCatalog(baseline.catalog, result.rows?.[0]?.snapshot));
  } catch {
    // Do not print provider errors, credentials or catalog definitions.
    failures.push('Cloud catalog unavailable — run inside the connected Lovable project; verification is incomplete.');
  }
  const securityTests = [
    'src/lib/templateVerification.test.ts', 'src/lib/securityBatch7.test.ts',
    'src/lib/edgeActionSecurity.test.ts', 'src/lib/definerRpcAccess.test.ts',
    'src/lib/avatarStorageAccess.test.ts', 'src/lib/onboardingReadAccess.test.ts',
    'src/lib/payrollPersistence.test.ts', 'src/lib/accountManagement.test.ts',
    'src/lib/employeeRegistrationDuplicates.test.ts', 'src/lib/publicReadHardening.test.ts',
    'src/lib/requestValidation.test.ts', 'src/lib/supportTicketOwnership.test.ts',
    'src/lib/tempPassword.test.ts', 'src/lib/spamGuard.test.ts',
    'src/lib/spreadsheetValidation.test.ts', 'src/lib/groupCapacity.test.ts',
    'src/lib/overtimeValidation.test.ts', 'supabase/functions/_shared/notifyOnce.test.ts',
    'supabase/functions/_shared/cronRunLog.test.ts', 'supabase/functions/auto-checkout/decide.test.ts',
  ];
  const test = spawnSync(process.execPath, [resolve(root, 'node_modules/vitest/vitest.mjs'), 'run', ...securityTests], {
    cwd: root, stdio: 'inherit', timeout: 300000,
    env: { ...process.env, RUN_PAYROLL_PERSISTENCE_TESTS: '1', RUN_DEFINER_RPC_TESTS: '1',
      RUN_AVATAR_POLICY_TESTS: '1', RUN_ONBOARDING_POLICY_TESTS: '1' },
  });
  if (test.error || test.status !== 0) failures.push('Regression tests failed or could not finish.');
  if (failures.length) {
    console.error('\nTemplate verification FAILED:\n' + failures.map(item => `- ${item}`).join('\n'));
    process.exitCode = 1;
  } else {
    console.log('\nTemplate verification PASSED: source safeguards, live RLS/policies/grants/functions/triggers/views and regression tests match.');
    console.log('Read-only check; does not apply migrations or verify service secrets, deployment, auth settings, or real-user access flows.');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();