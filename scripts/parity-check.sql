-- Talentos parity check — STRICTLY READ-ONLY (SELECT only; nothing is written).
-- Set the mode in the "params" CTE of each section: 'pre_setup' | 'post_first_admin' | 'original_project'.
--   pre_setup         fresh copy before /setup: every personal-data table must have 0 rows.
--   post_first_admin  after /setup: exactly 1 auth user / profile / user_role, audit_logs 0..10, rest 0.
--   original_project  structural checks only; row counts are reported as INFO.
-- Missing tables/triggers are reported as SKIPPED / MISSING, never as a crash.

-- 1) Data isolation (row counts)
WITH params AS (SELECT 'pre_setup'::text AS mode),
tables(name, max_post_admin) AS (VALUES
  ('employees',0),('payroll',0),('payroll_details',0),('payroll_runs',0),('pension_payments',0),
  ('salary_history',0),('compensation',0),('encrypted_employee_data',0),('leave_requests',0),
  ('leave_balances',0),('overtime_requests',0),('business_trip_requests',0),('expense_requests',0),
  ('service_trips',0),('budget_expenses',0),('attendance',0),('contracts',0),('documents',0),
  ('employee_reminders',0),('employee_history',0),('employee_immigration',0),('support_tickets',0),
  ('candidates',0),('notifications',0),('sms_logs',0),('login_history',0),('enterprise_api_keys',0),
  ('profiles',1),('user_roles',1),('audit_logs',10)
),
counts AS (
  SELECT t.name, t.max_post_admin, to_regclass('public.'||t.name) IS NOT NULL AS present,
    CASE WHEN to_regclass('public.'||t.name) IS NULL THEN NULL ELSE
      (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', t.name), false, true, '')))[1]::text::bigint END AS n
  FROM tables t
  UNION ALL
  SELECT 'auth.users', 1, true, (SELECT count(*) FROM auth.users)
)
SELECT c.name, c.n AS row_count,
  CASE
    WHEN NOT c.present THEN 'SKIPPED (TABLE_NOT_FOUND)'
    WHEN p.mode = 'original_project' THEN 'INFO'
    WHEN p.mode = 'pre_setup' THEN CASE WHEN c.n = 0 THEN 'OK' ELSE 'FAIL (expected 0)' END
    WHEN c.name IN ('auth.users','profiles','user_roles') THEN CASE WHEN c.n = 1 THEN 'OK' ELSE 'FAIL (expected exactly 1)' END
    ELSE CASE WHEN c.n <= c.max_post_admin THEN 'OK' ELSE format('FAIL (max %s)', c.max_post_admin) END
  END AS status
FROM counts c CROSS JOIN params p ORDER BY status DESC, c.name;

-- 2) Protective triggers (names verified against the original database)
WITH expected(tbl, trg) AS (VALUES
  ('payroll','payroll_insert_guard_trg'),('payroll','payroll_guard_trg'),('payroll','payroll_audit_trg'),
  ('leave_requests','a_request_insert_guard'),('leave_requests','trg_prevent_request_self_approval'),
  ('leave_requests','trg_prevent_modify_finalized_leave'),
  ('overtime_requests','a_request_insert_guard'),('overtime_requests','trg_prevent_request_self_approval'),
  ('overtime_requests','trg_prevent_modify_finalized_overtime'),('overtime_requests','trg_overtime_vs_attendance'),
  ('business_trip_requests','a_expense_trip_insert_guard'),('business_trip_requests','trg_prevent_request_self_approval'),
  ('business_trip_requests','trg_prevent_modify_finalized_business_trip'),
  ('expense_requests','a_expense_trip_insert_guard'),('service_trips','a_expense_trip_insert_guard'),
  ('budget_expenses','a_budget_expense_approval_guard'),('approval_step_decisions','trg_prevent_self_approval'),
  ('employees','employees_guard_protected_fields'),('support_tickets','guard_support_ticket_update'),
  ('candidates','trg_guard_public_candidate_insert'),('attendance','trg_enforce_group_manual_attendance_limit'),
  ('shift_schedules','trg_enforce_group_shift_limit'),('leave_balances','trg_compute_leave_balance'),
  ('employee_reminders','trg_prepare_employee_reminder')
)
SELECT e.tbl, e.trg,
  CASE WHEN to_regclass('public.'||e.tbl) IS NULL THEN 'SKIPPED (TABLE_NOT_FOUND)'
       WHEN EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = to_regclass('public.'||e.tbl)
                    AND t.tgname = e.trg AND NOT t.tgisinternal AND t.tgenabled <> 'D') THEN 'OK'
       ELSE 'MISSING_OR_DISABLED' END AS status
FROM expected e ORDER BY status DESC, e.tbl, e.trg;

-- 3) Anonymous access: list EVERY SECURITY DEFINER function anon can execute
SELECT n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||')' AS function,
  CASE WHEN n.nspname='public' AND p.proname='has_any_admin' THEN 'OK (EXPECTED)' ELSE 'FLAGGED (UNEXPECTED)' END AS status
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.prosecdef AND has_function_privilege('anon', p.oid, 'EXECUTE')
ORDER BY status DESC, function;

-- 4) RLS: every public table must have row level security enabled
SELECT c.relname AS table_name,
  CASE WHEN c.relrowsecurity THEN 'OK' ELSE 'FAIL (RLS disabled)' END AS status,
  (SELECT count(*) FROM pg_policies pp WHERE pp.schemaname='public' AND pp.tablename=c.relname) AS policies
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p')
ORDER BY c.relrowsecurity, c.relname;
