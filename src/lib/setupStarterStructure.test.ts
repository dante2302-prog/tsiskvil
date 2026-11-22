import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { chownSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// These tests never connect to Cloud. Run the committed functions against a disposable PostgreSQL cluster.
const available = ['initdb', 'pg_ctl', 'psql', 'runuser'].every(binary => {
  try { execFileSync('which', [binary], { stdio: 'ignore' }); return true; } catch { return false; }
});
const company = '11111111-1111-4111-8111-111111111111';
const owner = '22222222-2222-4222-8222-222222222222';
let directory = '';
const asDatabaseOwner = (binary: string, args: string[]) => execFileSync('runuser', ['-u', 'nobody', '--', realpathSync(execFileSync('which', [binary], { encoding: 'utf8' }).trim()), ...args], { encoding: 'utf8', stdio: 'pipe' });
const sql = (query: string) => execFileSync('psql', ['-h', directory, '-p', '55439', '-U', 'nobody', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-c', query], { encoding: 'utf8', stdio: 'pipe' }).trim();
const counts = () => JSON.parse(sql(`SELECT json_build_object('departments',(SELECT count(*) FROM departments),'positions',(SELECT count(*) FROM positions),'schedules',(SELECT count(*) FROM schedule_templates),'templates',(SELECT count(*) FROM onboarding_templates),'tasks',(SELECT count(*) FROM onboarding_tasks),'branches',(SELECT count(*) FROM branches),'leave',(SELECT count(*) FROM leave_types),'holidays',(SELECT count(*) FROM public_holidays),'features',(SELECT count(*) FROM company_features));`));

describe.skipIf(!available)('Starter structure — isolated PostgreSQL', () => {
  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'talentos-starter-'));
    chownSync(directory, 65534, 65534);
    asDatabaseOwner('initdb', ['-D', join(directory, 'data'), '-A', 'trust', '--no-locale']);
    asDatabaseOwner('pg_ctl', ['-D', join(directory, 'data'), '-l', join(directory, 'server.log'), '-o', `-k ${directory} -p 55439 -c listen_addresses=''`, '-w', 'start']);
    sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TYPE app_role AS ENUM ('admin');
      CREATE TABLE companies(id uuid, created_by uuid);
      CREATE TABLE user_roles(user_id uuid, role app_role);
      CREATE FUNCTION has_role(u uuid, r app_role) RETURNS boolean LANGUAGE sql AS 'SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u AND role=r)';
      CREATE TABLE branches(id uuid DEFAULT gen_random_uuid(),name text,name_en text,code text,city text,is_primary boolean,is_active boolean,created_at timestamptz DEFAULT now());
      CREATE TABLE leave_types(name text,name_en text,days_allowed int,requires_approval boolean,is_paid boolean,color text,created_by uuid);
      CREATE TABLE public_holidays(name text,holiday_date date,is_recurring boolean,year int,is_active boolean,created_by uuid,branch_id uuid);
      CREATE TABLE schedule_templates(name text,schedule_type text,start_time time,end_time time,break_duration int,weekly_hours int,work_days text[],is_default boolean,created_by uuid);
      CREATE TABLE departments(id uuid DEFAULT gen_random_uuid(),name text,name_en text,is_active boolean,created_by uuid);
      CREATE TABLE positions(title text,department_id uuid,level text,is_active boolean,created_by uuid,branch_id uuid);
      CREATE TABLE feature_definitions(feature_key text);
      INSERT INTO feature_definitions VALUES ('onboarding');
      CREATE TABLE company_features(company_id uuid,feature_key text,is_enabled boolean,enabled_by uuid);
      CREATE TABLE onboarding_templates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text,description text,position_type text,duration_days int,is_active boolean,created_by uuid);
      CREATE TABLE onboarding_tasks(template_id uuid REFERENCES onboarding_templates(id),title text,task_type text,assigned_to_role text,due_days int,is_mandatory boolean,order_index int);`);
    const legacy = readFileSync('supabase/migrations/20260922101035_89966249-1cec-44ec-8ecd-54c3fd8004b3.sql', 'utf8').split('-- Demo data (admin only)')[0];
    sql(legacy);
    sql(readFileSync('drizzle/migrations/0054_optional_first_run_starter_structure.sql', 'utf8'));
  }, 30000);
  beforeEach(() => {
    sql(`TRUNCATE companies,user_roles,branches,leave_types,public_holidays,schedule_templates,departments,positions,company_features,onboarding_tasks,onboarding_templates;
      INSERT INTO companies VALUES ('${company}','${owner}'); INSERT INTO user_roles VALUES ('${owner}','admin');`);
  });
  afterAll(() => {
    if (!directory) return;
    try { if (existsSync(join(directory, 'data/postmaster.pid'))) asDatabaseOwner('pg_ctl', ['-D', join(directory, 'data'), '-m', 'immediate', '-w', 'stop']); }
    finally { rmSync(directory, { recursive: true, force: true }); }
  });
  it('opt-in creates 5 departments, 9 positions, 3 schedules and 3 four-task templates', () => {
    sql(`SELECT seed_tenant_defaults('${company}','${owner}',true);`);
    expect(counts()).toEqual({ departments: 5, positions: 9, schedules: 3, templates: 3, tasks: 12, branches: 1, leave: 6, holidays: 13, features: 1 });
    expect(sql('SELECT min(n)||\',\'||max(n) FROM (SELECT count(*) n FROM onboarding_tasks GROUP BY template_id) t;')).toBe('4,4');
  });
  it('opt-out leaves organization/schedule/onboarding definitions empty and retains essential defaults', () => {
    sql(`SELECT seed_tenant_defaults('${company}','${owner}',false);`);
    expect(counts()).toEqual({ departments: 0, positions: 0, schedules: 0, templates: 0, tasks: 0, branches: 1, leave: 6, holidays: 13, features: 1 });
  });
  it('retries do not duplicate starter records', () => {
    sql(`SELECT seed_tenant_defaults('${company}','${owner}',true); SELECT seed_tenant_defaults('${company}','${owner}',true);`);
    expect(counts().templates).toBe(3);
    expect(counts().tasks).toBe(12);
    expect(counts().departments).toBe(5);
  });
  it('preserves an existing onboarding template rather than replacing or adding defaults', () => {
    sql(`INSERT INTO onboarding_templates(name,duration_days) VALUES ('Existing custom template',45); SELECT seed_tenant_defaults('${company}','${owner}',true);`);
    expect(counts().templates).toBe(1);
    expect(counts().tasks).toBe(0);
    expect(sql('SELECT duration_days FROM onboarding_templates;')).toBe('45');
  });
  it.each(['anon', 'authenticated'])('denies the %s role', role => {
    expect(() => sql(`SET ROLE ${role}; SELECT public.seed_tenant_defaults('${company}','${owner}',true);`)).toThrow();
  });
  it('denies an unverified owner', () => {
    expect(() => sql(`SELECT public.seed_tenant_defaults('${company}','33333333-3333-4333-8333-333333333333',true);`)).toThrow();
    expect(counts().branches).toBe(0);
  });
});