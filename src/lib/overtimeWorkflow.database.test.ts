import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { chownSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Run the actual migration in an isolated cluster, never against employee records.
let dir = '';
const manager = '11111111-1111-4111-8111-111111111111';
const hr = '22222222-2222-4222-8222-222222222222';
const employee = '33333333-3333-4333-8333-333333333333';
const outsider = '44444444-4444-4444-8444-444444444444';
const owner = (bin: string, args: string[]) => execFileSync('runuser', ['-u', 'nobody', '--', realpathSync(execFileSync('which', [bin], { encoding: 'utf8' }).trim()), ...args], { encoding: 'utf8', stdio: 'pipe' });
const sql = (q: string) => execFileSync('psql', ['-h', dir, '-p', '55441', '-U', 'nobody', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At', '-c', q], { encoding: 'utf8', stdio: 'pipe' }).trim();
const act = (id: string, q: string) => sql(`SELECT set_config('test.actor','${id}',false); ${q}`);
const review = () => act(manager, "UPDATE overtime_requests SET manager_decision='confirmed';");
describe('actual two-stage SQL guard', () => {
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'overtime-workflow-')); chownSync(dir, 65534, 65534);
    owner('initdb', ['-D', join(dir, 'data'), '-A', 'trust', '--no-locale']);
    owner('pg_ctl', ['-D', join(dir, 'data'), '-l', join(dir, 'log'), '-o', `-k ${dir} -p 55441 -c listen_addresses=''`, '-w', 'start']);
    sql(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.actor',true),'')::uuid $$;
      CREATE TABLE employees(id uuid, user_id uuid);
      CREATE TABLE user_roles(user_id uuid, role text);
      CREATE FUNCTION has_role(u uuid,r text) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u AND role=r) $$;
      CREATE FUNCTION is_department_manager_of(e uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT auth.uid()='${manager}'::uuid AND e='${employee}'::uuid $$;
      CREATE TABLE overtime_requests(id uuid DEFAULT gen_random_uuid(),employee_id uuid,user_id uuid,status text DEFAULT 'pending', approved_by uuid,approved_at timestamptz,updated_at timestamptz,work_date date,hours numeric,start_time time,end_time time,overtime_type text,reason text);
      CREATE POLICY "Managers can update overtime requests" ON overtime_requests FOR UPDATE USING (true);
      CREATE POLICY "Users can view their own overtime requests" ON overtime_requests FOR SELECT USING (true);
      INSERT INTO user_roles VALUES ('${manager}','department_manager'),('${hr}','hr_manager'),('${employee}','admin'),('${outsider}','department_manager');
      INSERT INTO employees VALUES ('${employee}','${employee}');`);
    sql(readFileSync('drizzle/migrations/0060_overtime_two_stage_approval.sql', 'utf8'));
  }, 30000);
  beforeEach(() => sql(`TRUNCATE overtime_requests; INSERT INTO overtime_requests(employee_id,user_id,hours) VALUES ('${employee}','${employee}',2);`));
  afterAll(() => { if (dir) { owner('pg_ctl', ['-D', join(dir, 'data'), '-m', 'immediate', '-w', 'stop']); rmSync(dir, { recursive: true, force: true }); } });
  it('manager review persists server-authored reviewer and leaves status pending', () => {
    review(); expect(sql(`SELECT status||':'||manager_decision||':'||manager_reviewed_by||':'||(manager_reviewed_at IS NOT NULL) FROM overtime_requests`)).toBe(`pending:confirmed:${manager}:true`);
  });
  it('manager cannot finally approve', () => { review(); expect(() => act(manager,"UPDATE overtime_requests SET status='approved'")).toThrow(); });
  it('manager cannot finally reject', () => expect(() => act(manager,"UPDATE overtime_requests SET status='rejected'")).toThrow());
  it('outsider cannot review another team', () => expect(() => act(outsider,"UPDATE overtime_requests SET manager_decision='confirmed'")).toThrow());
  it('HR cannot finalize before manager review', () => expect(() => act(hr,"UPDATE overtime_requests SET status='approved'")).toThrow());
  it('HR final approval persists after manager recommendation', () => { review(); act(hr,"UPDATE overtime_requests SET status='approved'"); expect(sql('SELECT status||\':\'||approved_by FROM overtime_requests')).toBe(`approved:${hr}`); });
  it('HR can reject following a manager recommendation', () => { review(); act(hr,"UPDATE overtime_requests SET status='rejected'"); expect(sql('SELECT status FROM overtime_requests')).toBe('rejected'); });
  it('own admin approval is blocked', () => { review(); expect(() => act(employee,"UPDATE overtime_requests SET status='approved'")).toThrow(); });
  it('review cannot smuggle changed hours', () => expect(() => act(manager,"UPDATE overtime_requests SET manager_decision='confirmed',hours=20")).toThrow());
  it('HR cannot forge manager review', () => expect(() => act(hr,"UPDATE overtime_requests SET manager_decision='confirmed'")).toThrow());
  it('HR edits reset stale recommendation', () => { review(); act(hr,'UPDATE overtime_requests SET hours=1'); expect(sql('SELECT manager_decision IS NULL AND manager_reviewed_by IS NULL FROM overtime_requests')).toBe('t'); });
  it('finalized recommendation is immutable', () => { review(); act(hr,"UPDATE overtime_requests SET status='approved'"); expect(() => act(manager,"UPDATE overtime_requests SET manager_decision='rejected'")).toThrow(); });
});