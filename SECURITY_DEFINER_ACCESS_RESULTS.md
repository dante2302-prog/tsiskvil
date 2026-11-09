# SECURITY DEFINER authorization results — 2026-11-09

## Applied scope
- One new migration: `drizzle/migrations/0038_definer_rpc_authorization_and_confirmed_employee_linking.sql`; historical migrations unchanged.
- Soft-delete/restore: Admin/HR only; exact app allowlist: employees, documents, leave_requests, contracts, attendance, candidates. Archive tables and views excluded.
- Points: public RPC Admin/HR or service_role only. Null UID alone is not treated as service authorization. Six automatic triggers retain existing calculations through an owner-only implementation with no anon/authenticated EXECUTE.
- Email lookup: self or Admin/HR. Cache writes: service_role only (including removal of PUBLIC inherited access). Login history: caller UUID only.
- Signup insert and confirmation lifecycle: email must be confirmed; existing employee user_id is never overwritten. Employee lookup prefers existing UUID link and permits email fallback only for confirmed users and NULL user_id.

## Verification
- Live write-capable rollback-only tests passed: employee delete/restore/points/foreign-email/foreign-login denied; own email and own login accepted; HR six-table operations and email lookup accepted; Admin/HR/service point writes accepted. All writes rolled back.
- Live linking tests passed with rollback: confirmed unassigned fallback works; unconfirmed fallback returns NULL; confirmation links unassigned row; existing other owner survives reconfirmation. No permanent account/data changes.
- Initial test fixture held employee plus privileged roles; corrected to a strictly nonprivileged employee. Read-only diagnostic CLI cannot execute mutation RPCs, so runtime verification used the privileged data tool with simulated JWT context, not a real user session.
- Browser registration/confirmation and an actual automatic gamification event were not exercised. Six trigger bindings/bodies and private-implementation ACL verified, but this is not an end-to-end UI claim.

## Remaining caller-check gaps (not changed)
These are not all confirmed vulnerabilities. Parameterized permission predicates and narrow configuration readers may intentionally lack a caller guard. EXECUTE grants alone and the presence of auth.uid() do not prove full authorization.

- `actual_overtime_for(uuid,date)` — Attendance and overtime for arbitrary employee; also executable by anon.
- `can_view_leave_request_details(uuid,uuid)` — Self branch uses get_current_employee_id; role branches trust supplied _user_id, not necessarily caller.
- `can_view_task(uuid,tasks)` — Permission boolean based on supplied identity, not verified caller.
- `check_annual_leave_balance(uuid,integer)` — Leave balance for arbitrary employee.
- `check_password_strength(text)` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `check_unsigned_documents()` — Creates notifications/SMS without caller authorization.
- `get_ai_cache(text)` — Reads cached responses by key and increments counters; no ownership scope.
- `get_default_branch_id()` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `get_employee_directory()` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `get_enabled_features()` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `get_organization_display_name()` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `get_public_table_names()` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `get_user_branches(uuid)` — Branch assignments for supplied user ID.
- `get_user_primary_branch(uuid)` — Primary branch for supplied user ID.
- `group_hours_used(uuid,date)` — Group attendance/planned totals; also executable by anon.
- `group_limit_for(uuid,date)` — Group daily limits; also executable by anon.
- `has_any_admin()` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `has_custom_permission(uuid,text)` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `has_feature(uuid,text)` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `has_role(uuid,app_role)` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `is_feature_enabled(text)` — Narrow configuration/permission/directory helper; no caller identity binding. Review according to intended output.
- `is_manager_of_employee(uuid,uuid)` — Relationship boolean for supplied identity; legacy email matching.
- `log_security_event(text,text,text,uuid,jsonb)` — Accepts arbitrary user ID and log content.
- `search_knowledge_base(text,text,text,integer)` — Unscoped knowledge search; inspect content sensitivity.
- `user_has_branch_access(uuid,uuid)` — Permission boolean based on supplied identity, not verified caller.

## Complete executable inventory
60 functions: 53 ordinary functions, 7 trigger functions. Trigger-returning functions cannot be invoked as ordinary RPCs.

| Signature | authenticated | anon | Caller-check evidence |
|---|---|---|---|
| `actual_overtime_for(uuid,date)` | yes | yes | No caller identity binding |
| `award_points(uuid,integer,text,text,uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `can_manage_employee_photo(uuid)` | yes | yes | Caller identity/role referenced; full authorization not certified |
| `can_view_employee_sensitive(uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `can_view_employee(uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `can_view_leave_request_details(uuid,uuid)` | yes | no | Self branch uses get_current_employee_id; role branches trust supplied _user_id, not necessarily caller. |
| `can_view_sensitive_employee_data(uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `can_view_task(uuid,tasks)` | yes | no | No caller identity binding |
| `check_annual_leave_balance(uuid,integer)` | yes | no | No caller identity binding |
| `check_password_strength(text)` | yes | no | No caller identity binding |
| `check_unsigned_documents()` | yes | no | No caller identity binding |
| `clear_demo_data()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `create_audit_log(text,text,text,jsonb,text)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `default_branch_id()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `delete_employees_permanently(uuid[])` | yes | no | Caller identity/role referenced; full authorization not certified |
| `detect_group_capacity_breach()` | yes | yes | Trigger only; not an ordinary RPC |
| `enforce_group_manual_attendance_limit()` | yes | yes | Trigger only; not an ordinary RPC |
| `enforce_group_shift_limit()` | yes | yes | Trigger only; not an ordinary RPC |
| `enforce_overtime_vs_attendance()` | yes | yes | Trigger only; not an ordinary RPC |
| `get_ai_cache(text)` | yes | no | No caller identity binding |
| `get_current_employee_id()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `get_default_branch_id()` | yes | no | No caller identity binding |
| `get_employee_directory()` | yes | no | No caller identity binding |
| `get_employee_payroll_admin(uuid,integer)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `get_enabled_features()` | yes | no | No caller identity binding |
| `get_my_custom_roles()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `get_my_payroll_records(integer,integer)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `get_organization_display_name()` | yes | no | No caller identity binding |
| `get_public_table_names()` | yes | no | No caller identity binding |
| `get_team_still_in_office()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `get_user_branches(uuid)` | yes | no | No caller identity binding |
| `get_user_email_by_id(uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `get_user_primary_branch(uuid)` | yes | no | No caller identity binding |
| `group_hours_used(uuid,date)` | yes | yes | No caller identity binding |
| `group_limit_for(uuid,date)` | yes | yes | No caller identity binding |
| `guard_public_candidate_insert()` | yes | yes | Trigger only; not an ordinary RPC |
| `has_any_admin()` | yes | no | No caller identity binding |
| `has_custom_permission(uuid,text)` | yes | no | No caller identity binding |
| `has_feature(uuid,text)` | yes | no | No caller identity binding |
| `has_role(uuid,app_role)` | yes | no | No caller identity binding |
| `is_department_manager_of(uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `is_feature_enabled(text)` | yes | no | No caller identity binding |
| `is_manager_of_employee(uuid,uuid)` | yes | no | No caller identity binding |
| `load_test_db_stats()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `log_login_with_anomaly_check(uuid,text,text,text,text,text)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `log_security_event(text,text,text,uuid,jsonb)` | yes | no | No caller identity binding |
| `mark_password_changed()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `prevent_self_approval()` | yes | yes | Trigger only; not an ordinary RPC |
| `protect_last_admin_role()` | yes | yes | Trigger only; not an ordinary RPC |
| `redeem_reward(uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `refresh_salary_benchmarks()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `report_overtime_violation(uuid,date,numeric)` | yes | yes | Caller identity/role referenced; full authorization not certified |
| `restore_deleted_record(text,uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `run_workflow(uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `run_workflows()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `search_knowledge_base(text,text,text,integer)` | yes | no | No caller identity binding |
| `seed_demo_data()` | yes | no | Caller identity/role referenced; full authorization not certified |
| `set_employee_avatar(uuid,text)` | yes | no | Checks caller through can_manage_employee_photo. |
| `soft_delete_record(text,uuid)` | yes | no | Caller identity/role referenced; full authorization not certified |
| `user_has_branch_access(uuid,uuid)` | yes | no | No caller identity binding |
