# Talentos — new copy setup

1. Remix the project; the new copy gets its own empty Lovable Cloud backend. No employee data, secrets or memory are copied.
2. Preserve both `supabase/migrations` (historical schema) and `drizzle/migrations` (current changes). Verify the new copy's applied schema; do not assume migration deployment without checking.
3. Open the app: with zero admins it redirects to `/setup` to create the first Admin; the route locks afterwards. First-admin password minimum: 10 characters. The starter-structure switch is on by default: 5 departments, 9 positions, 3 schedules and 3 onboarding templates (4 tasks each). Turn it off to keep those lists empty. Head Office, leave types, holidays and module initialization still run. No demo staff or payroll is loaded; the administrator's own employee card is created as before.
4. Add required secrets (email/SMS/partner keys, encryption key of 32 bytes) in backend settings.
5. Run `node scripts/verify-template.mjs` — read-only; it fails on any drift from `scripts/template-security-baseline.json`. Review drift manually; never auto-refresh the baseline.
6. Parity check: run `scripts/parity-check.sql` (read-only) in the SQL runner. Use mode `pre_setup` before /setup, `post_first_admin` after creating the first admin, `original_project` on the source project (structure only). Any FAIL, MISSING or FLAGGED row must be reviewed.

If the app shows "კონფიგურაცია არასრულია", backend environment variables are missing.

Read `TEMPLATE.md` before changing existing setup/password/onboarding capabilities. They are already implemented and should not be rebuilt in each copy. Integration secrets, real staff records, login sessions and personal guide progress are not part of reusable starter data.

The security baseline is deliberately not refreshed by feature work. Verification may report source/catalog drift after reviewed changes; this is not a successful parity result. Review the baseline separately before certifying a template. Never clear source data or remove its admins to test `/setup`; full first-admin provisioning must be tested in an isolated copy.
