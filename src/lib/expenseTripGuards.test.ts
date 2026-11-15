import { execFileSync } from 'node:child_process';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Execute deployed trigger definitions against synthetic rows in an isolated PostgreSQL instance.
// Never point this suite at the application database.
describe.skipIf(process.env.RUN_EXPENSE_GUARD_TESTS !== '1')('expense/trip trigger behavior', () => {
  const sql = postgres({ host: '/tmp/expense-guard-db', port: 55439, username: 'nobody', database: 'postgres', max: 1 });
  const actor = '00000000-0000-0000-0000-000000000001';
  const other = '00000000-0000-0000-0000-000000000002';
  const employee = '00000000-0000-0000-0000-000000000003';
  const query = (q: string) => JSON.parse(execFileSync('lovable', ['supabase', 'query', '--json', q], { encoding: 'utf8' })).rows;
  const functions = ['guard_budget_expense_approval_fields', 'check_expense_approval_requirement', 'guard_expense_trip_insert', 'prevent_request_self_approval', 'prevent_modify_finalized_business_trip'];
  let guards: { proname: string; definition: string; prosecdef: boolean; proconfig: string[]; anon: boolean; authenticated: boolean }[] = [];
  const session = async (role: string, user = actor) => {
    await sql`select set_config('test.actor', ${user}, false),set_config('test.role', ${role}, false)`;
  };

  beforeAll(async () => {
    guards = query(`SELECT p.proname,pg_get_functiondef(p.oid) AS definition,p.prosecdef,p.proconfig,has_function_privilege('anon',p.oid,'EXECUTE') AS anon,has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN (${functions.map(f => `'${f}'`).join(',')})`);
    expect(guards).toHaveLength(5);
    await sql.unsafe(`CREATE SCHEMA auth;
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT NULLIF(current_setting('test.actor',true),'')::uuid$$;
      CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$SELECT COALESCE(current_setting('test.role',true)=$2,false)$$;
      CREATE TABLE employees(id uuid,user_id uuid);
      CREATE TABLE budget_expenses(id int PRIMARY KEY,amount numeric,status text DEFAULT 'approved',approval_threshold numeric DEFAULT 1000,approval_required boolean DEFAULT false,approved_by uuid,approved_at timestamptz);
      CREATE TABLE business_trip_requests(id int PRIMARY KEY,employee_id uuid,user_id uuid,status text,approved_by uuid,approved_at timestamptz,manager_approved_by uuid,manager_approved_at timestamptz,hr_approved_by uuid,hr_approved_at timestamptz,rejection_reason text,destination text);
      CREATE TABLE expense_requests(id int PRIMARY KEY,status text,reviewed_by uuid,reviewed_at timestamptz,review_notes text,paid_at timestamptz);
      CREATE TABLE service_trips(id int PRIMARY KEY,status text,approved_at timestamptz,rejection_reason text);`);
    for (const guard of guards) await sql.unsafe(guard.definition);
    // Use actual deployed trigger attachments and ordering, not a hand-written test attachment.
    const triggers = query("SELECT pg_get_triggerdef(t.oid) AS definition FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND c.relname IN ('budget_expenses','business_trip_requests','expense_requests','service_trips') AND t.tgname IN ('a_budget_expense_approval_guard','expense_approval_check_trigger','a_expense_trip_insert_guard','trg_prevent_request_self_approval','trg_prevent_modify_finalized_business_trip')");
    expect(triggers).toHaveLength(7);
    for (const trigger of triggers) await sql.unsafe(trigger.definition);
  }, 30000);

  beforeEach(async () => {
    await sql.unsafe('TRUNCATE budget_expenses,business_trip_requests,expense_requests,service_trips,employees');
    await sql`INSERT INTO employees VALUES (${employee},${actor})`;
    await session('employee');
  });
  afterAll(async () => { await sql.end(); });

  it('ignores a forged 50000 threshold and approval on a 1000 expense', async () => {
    const [row] = await sql`INSERT INTO budget_expenses(id,amount,approval_threshold,approved_by,approved_at) VALUES (1,1000,50000,${actor},now()) RETURNING *`;
    expect(row).toMatchObject({ status: 'pending', approval_threshold: '1000', approved_by: null, approved_at: null, approval_required: true });
  });
  it('retains automatic approval below 1000', async () => {
    const [row] = await sql`INSERT INTO budget_expenses(id,amount,status) VALUES (1,999,'pending') RETURNING *`;
    expect(row).toMatchObject({ status: 'approved', approval_required: false });
  });
  it('preserves stored threshold and approval metadata on nonprivileged updates', async () => {
    await session('admin');
    await sql`INSERT INTO budget_expenses VALUES (1,2000,'pending',1500,true,NULL,NULL)`;
    await session('employee');
    const [row] = await sql`UPDATE budget_expenses SET approval_threshold=50000,approved_by=${actor},approved_at=now(),status='approved' RETURNING *`;
    expect(row).toMatchObject({ approval_threshold: '1500', approved_by: null, approved_at: null, status: 'pending' });
  });
  it.each(['admin', 'hr_manager'])('%s keeps budget decision and threshold permissions', async role => {
    await session(role);
    const [row] = await sql`INSERT INTO budget_expenses(id,amount,approval_threshold,status,approved_by,approved_at) VALUES (1,2000,1500,'approved',${actor},now()) RETURNING *`;
    expect(row).toMatchObject({ approval_threshold: '1500', status: 'approved', approved_by: actor });
    expect(row.approved_at).not.toBeNull();
  });
  it('system budget inserts are unchanged', async () => {
    await session('', '');
    const [row] = await sql`INSERT INTO budget_expenses(id,amount,approval_threshold,status,approved_by) VALUES (1,2000,50000,'approved',${other}) RETURNING *`;
    expect(row).toMatchObject({ approval_threshold: '50000', status: 'approved', approved_by: other });
  });
  it.each(['employee', 'department_manager', 'admin', 'hr_manager'])('%s business trip inserts start pending and clear every decision field', async role => {
    await session(role);
    const [row] = await sql`INSERT INTO business_trip_requests VALUES (1,${employee},${actor},'approved',${actor},now(),${actor},now(),${actor},now(),'forged','Tbilisi') RETURNING *`;
    expect(row).toMatchObject({ status: 'pending', approved_by: null, approved_at: null, manager_approved_by: null, manager_approved_at: null, hr_approved_by: null, hr_approved_at: null, rejection_reason: null });
  });
  it('expense inserts cannot arrive reimbursed or reviewed', async () => {
    const [row] = await sql`INSERT INTO expense_requests VALUES (1,'reimbursed',${actor},now(),'forged',now()) RETURNING *`;
    expect(row).toMatchObject({ status: 'pending', reviewed_by: null, reviewed_at: null, review_notes: null, paid_at: null });
  });
  it('service trip inserts clear approval and rejection fields', async () => {
    const [row] = await sql`INSERT INTO service_trips VALUES (1,'approved',now(),'forged') RETURNING *`;
    expect(row).toMatchObject({ status: 'pending', approved_at: null, rejection_reason: null });
  });
  it.each(['business_trip_requests', 'expense_requests', 'service_trips'])('system %s inserts retain supplied status', async table => {
    await session('', '');
    const [row] = await sql.unsafe(`INSERT INTO ${table}(id,status) VALUES(1,'approved') RETURNING status`);
    expect(row.status).toBe('approved');
  });
  it.each(['department_manager', 'admin', 'hr_manager'])('%s cannot approve a UUID-linked own trip', async role => {
    await session(role);
    await sql`INSERT INTO business_trip_requests(id,employee_id,user_id,status) VALUES (1,${employee},${other},'pending')`;
    await expect(sql`UPDATE business_trip_requests SET status='approved' WHERE id=1`).rejects.toMatchObject({ code: '42501' });
  });
  it.each(['approved', 'rejected'])('manager cannot modify or delete a %s trip', async status => {
    await session('', '');
    await sql`INSERT INTO business_trip_requests(id,status) VALUES(1,${status})`;
    await session('department_manager');
    await expect(sql`UPDATE business_trip_requests SET destination='changed' WHERE id=1`).rejects.toMatchObject({ code: '42501' });
    await expect(sql`DELETE FROM business_trip_requests WHERE id=1`).rejects.toMatchObject({ code: '42501' });
  });
  it.each(['admin', 'hr_manager'])('%s can still modify finalized other-person trips', async role => {
    await session('', '');
    await sql`INSERT INTO business_trip_requests(id,status) VALUES (1,'approved')`;
    await session(role);
    const [row] = await sql`UPDATE business_trip_requests SET destination='changed' WHERE id=1 RETURNING destination`;
    expect(row.destination).toBe('changed');
  });
  it('manager can still approve another employee pending trip', async () => {
    await session('department_manager');
    await sql`INSERT INTO business_trip_requests(id,user_id,status) VALUES(1,${other},'pending')`;
    const [row] = await sql`UPDATE business_trip_requests SET status='approved' WHERE id=1 RETURNING status`;
    expect(row.status).toBe('approved');
  });
  it('expense review and reimbursement UPDATE flow remains available', async () => {
    await sql`INSERT INTO expense_requests(id,status) VALUES(1,'pending')`;
    await session('hr_manager');
    await sql`UPDATE expense_requests SET status='approved',reviewed_by=${actor},reviewed_at=now()`;
    const [row] = await sql`UPDATE expense_requests SET status='reimbursed',paid_at=now() RETURNING *`;
    expect(row).toMatchObject({ status: 'reimbursed', reviewed_by: actor });
    expect(row.paid_at).not.toBeNull();
  });
  it('new trigger functions are security-definer with fixed path and no client execute', () => {
    for (const guard of guards.filter(g => g.proname !== 'check_expense_approval_requirement')) {
      expect(guard).toMatchObject({ prosecdef: true, anon: false, authenticated: false });
      expect(guard.proconfig).toContain('search_path=public');
    }
  });
});