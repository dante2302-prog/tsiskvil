# Talentos — new copy setup

1. Remix the project; the new copy gets its own empty Lovable Cloud backend. No employee data, secrets or memory are copied.
2. Migrations in `supabase/migrations` recreate all tables, RLS, triggers and guards in order.
3. Open the app: with zero admins it redirects to `/setup` to create the first Admin; the route locks afterwards.
4. Add required secrets (email/SMS/partner keys, encryption key of 32 bytes) in backend settings.
5. Run `node scripts/verify-template.mjs` — read-only; it fails on any drift from `scripts/template-security-baseline.json`. Review drift manually; never auto-refresh the baseline.
6. Parity check: personal-data tables (employees, payroll, leave_requests, ...) must contain 0 rows in a fresh copy.

If the app shows "კონფიგურაცია არასრულია", backend environment variables are missing.
