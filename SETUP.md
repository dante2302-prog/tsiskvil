# Talentos — new copy setup

1. Remix the project; the new copy gets its own empty Lovable Cloud backend. No employee data, secrets or memory are copied.
2. Migrations in `supabase/migrations` recreate all tables, RLS, triggers and guards in order.
3. Open the app: with zero admins it redirects to `/setup` to create the first Admin; the route locks afterwards.
4. Add required secrets (email/SMS/partner keys, encryption key of 32 bytes) in backend settings.
5. Run `node scripts/verify-template.mjs` — read-only; it fails on any drift from `scripts/template-security-baseline.json`. Review drift manually; never auto-refresh the baseline.
6. Parity check: run `scripts/parity-check.sql` (read-only) in the SQL runner. Use mode `pre_setup` before /setup, `post_first_admin` after creating the first admin, `original_project` on the source project (structure only). Any FAIL, MISSING or FLAGGED row must be reviewed.

If the app shows "კონფიგურაცია არასრულია", backend environment variables are missing.
