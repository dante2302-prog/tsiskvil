# Setup a new instance (Remix)

1. **A Remix gets its own backend.** Code and schema are copied; data, users, and secret values are not. Nothing from the original project is shared.
2. **Apply migrations.** They contain no admin, company, or "setup done" flag — only reference data (roles enum, leave/benefit/deduction types, templates).
3. **Run the setup wizard immediately.** Open the app → `/auth` redirects to `/setup` while the instance has no admin. Enter the company, then the first admin.
4. **Setup closes permanently** once an admin exists in this instance's own `user_roles` (joined to its own auth users). Enforced server-side: `provision-tenant` returns 409 and `bootstrap_admin_role` uses an advisory lock; anonymous users cannot create admins.
5. Re-enter secret values (SMS, email, partners) in the new project.

## Verification checklist

```sql
-- must return 0 rows except has_any_admin
select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prosecdef and has_function_privilege('anon', p.oid, 'EXECUTE');

-- guards must be present
select c.relname, t.tgname from pg_trigger t join pg_class c on c.oid=t.tgrelid
where not t.tgisinternal and c.relname in
('payroll','leave_requests','overtime_requests','expense_requests','business_trip_requests','budget_expenses','service_trips')
order by 1,2;
```
- `has_any_admin()` returns `false` before setup and `true` after.
- Apply the complete current migration history, including `drizzle/migrations/0052_sync_first_run_setup.sql`: it explicitly restores the public boolean check and service-only bootstrap permissions. Do not edit protected legacy migrations or copy original-instance data to fix setup.
- Run `node scripts/verify-template.mjs` (read-only).
