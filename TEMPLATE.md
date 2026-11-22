# Talentos remix invariants

Read this before changing setup, authentication or onboarding in a new copy. These capabilities already exist; diagnose their current implementation rather than rebuilding them.

## Existing capabilities
- `/setup` (`src/pages/Setup.tsx`) is the sole first-company wizard. `has_any_admin()` fails closed; `provision-tenant` checks again and `bootstrap_admin_role` serializes first-admin creation. Never introduce a universal account/password or bypass these checks.
- First-admin and reset password validation require at least 10 characters. Keep localized password error mapping in `src/lib/passwordErrors.ts`, recovery-link handling and the mandatory post-reset change flow. Profile password changes do not ask for the current password. Never output passwords.
- The 25-step Admin/HR guide already lives in `src/lib/onboardingGuide.ts`, `OnboardingGuideContext`, the header launcher, sidebar highlights and minimizable guide bar. Progress is personal and local; it is not copied to other accounts/projects and never writes business records.
- `NewOnboardingDialog` is a separate employee workflow: selects an employee/template and creates their onboarding tasks through caller-scoped access. Do not confuse it with the system guide. Buddy assignment is not implemented.
- Initial structure is optional: schedules, departments, positions and reusable onboarding templates. Branch, leave types, holidays and feature initialization remain part of setup. No sample staff, salary, attendance, requests or credentials are seeded.

## Copy verification
- Code and committed migration history travel with the copy; an actual fresh-copy test is required to confirm deployment and bootstrap. Keep both historical `supabase/migrations` and current `drizzle/migrations`; do not assume one directory alone is the entire schema history.
- Never transfer real company records, credentials, integration secrets, authentication sessions or local guide progress to another client. Enter a new company's first administrator through setup; configure its own delivery/integration secrets separately.
- `scripts/verify-template.mjs` and `scripts/parity-check.sql` stay read-only. Do not refresh the committed security baseline automatically or repair drift during verification. New reviewed changes can produce expected drift, but the check must still fail until a separate baseline review.
- Run parity `pre_setup` before creating the admin, `post_first_admin` afterwards, and `original_project` only for structural checks. Investigate flags; never suppress them to claim a complete template.
- Never test fresh provisioning by deleting source data/admins. Verify it in an isolated Remix. The source can only prove the closed-setup path.