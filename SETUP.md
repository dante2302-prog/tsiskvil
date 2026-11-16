# Setup a new instance (Remix)

1. **A Remix gets its own backend.** Code and schema are copied; data, users, and secret values are not. Nothing from the original project is shared.
2. **Apply the complete migrations through the supported Cloud workflow.** Preserve both migration directories and their order; do not manually duplicate them across histories. Legacy migrations include sample objectives/results, HQ, and organization defaults: see `REMIX_SEED_AUDIT.md`. A fresh-empty installation is not yet verified; do not copy original rows or delete original data to make a check pass.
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

## Approved reference scope (2026-11-16)

The user approved **wizard-only, generic** primary branch, departments/positions, expense categories, holidays and schedule templates. Never copy the original organization's rows. Per-diem rates and hotel limits were **not selected**; do not add them. Existing legacy defaults remain unchanged pending a reviewed fresh-install-only resolution. Additional customizable templates, reward commitments, workflow activation and delivery settings require review.

## PARITY CHECK — original vs fresh instance

Run the SELECT statements in `scripts/remix-parity.sql` through each instance's trusted Cloud SQL tools. They list all public base tables, public/storage policies, application-owned triggers (including auth lifecycle attachments), public functions, grants, constraints, indexes, views and bucket definitions. Compare counts **and** names, hashes, permissions, RLS flags and enabled states. Equal counts alone do not prove parity. Hash differences need review; do not automatically update the committed baseline or repair policies.

Summary SQL (the file contains the detailed listings):

```sql
select 'tables' as kind, count(*) as total
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('r','p')
union all select 'policies', count(*) from pg_policies
where schemaname in ('public','storage')
union all select 'functions', count(*) from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prokind='f'
union all select 'triggers', count(*) from pg_trigger t
join pg_class c on c.oid=t.tgrelid
join pg_namespace n on n.oid=c.relnamespace
join pg_proc p on p.oid=t.tgfoid
join pg_namespace fn on fn.oid=p.pronamespace
where not t.tgisinternal and (n.nspname='public' or fn.nspname='public')
order by kind;
```

Explicitly compare `payroll_guard`, `payroll_insert_guard`, `payroll_audit`, `reopen_payroll`, leave/overtime/business-trip/expense/service-trip guards and the budget expense guard by **function signature/hash and trigger attachment**, not just name. All bucket policies, file-size/MIME restrictions and public/private flags must match; stored files must not transfer.

### Zero personal/organization rows — fresh instance only, before setup

Generate the complete count-only SQL:

```sh
node scripts/remix-empty-check.mjs > /tmp/remix-empty-check.sql
```

Run its SELECT statements **only on the new instance before the wizard**. Every `empty` table must return `0`; `auth_user_count` and `stored_file_count` must also be `0`, and `setup_closed` must be `false`. The generator never contacts Cloud or writes data. It uses the 213-table classification in `scripts/remix-table-classification.json`. Compare the live table listing against that inventory: a new/unlisted table is a failed review, not an automatic reference exception. `reference`/`review_required` tables must contain only vetted generic entries, never tenant IDs, names, contacts, custom rates or original-user ownership.

After wizard setup, company/admin/profile/employee and approved generic defaults legitimately become nonzero; do not apply the pre-wizard zero requirement then. Job logs and runtime records may also be created in the new instance. Do not disable guards or delete audit rows to force zero counts.

### Checks SQL does not cover

- Compare the complete code, UI, formulas/constants, dependency locks, both migration histories, edge-function source and deployed function list against the original commit, excluding generated instance-specific connection files. Never hardcode the original connection as a fallback.
- Verify the new project really owns a separate backend and storage, and its generated connection settings point only there. No original auth users, sessions, passwords, files, credentials or runtime endpoints may transfer.
- Reconfigure secrets and hosted auth/providers, redirect origins, background dispatcher and push endpoints for the new instance. Do not export original `private`/secret values.
- Anonymous SECURITY DEFINER access must have no unexpected entries. The existing `has_any_admin()` boolean-only exception is needed by the wizard; removing it would change the current flow. Bootstrap remains service-only.
- Open the published fresh instance, complete its wizard with new company/admin input, verify read-back, then confirm setup is closed and extra anonymous admin creation is denied. Do not perform this flow on the original.

**Status:** schema SQL and classification checks are available; fresh Remix replay/publication/end-to-end setup are unverified. Legacy sample-data and original-endpoint seeds listed in `REMIX_SEED_AUDIT.md` remain blockers, not silently repaired.
