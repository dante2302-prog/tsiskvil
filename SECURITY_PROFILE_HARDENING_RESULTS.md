# Profile directory and small hardening — 2026-11-08

## Completed
- Applied `0033_profile_display_directory_and_dead_cron_cleanup`: authenticated-only directory exposes exactly `id`, `full_name`, `avatar_url`; redundant broad policy is removed idempotently; anonymous profile access revoked; obsolete cron job absent.
- Chat's three profile fallbacks, Notifications, four activity lookups and Settings' other-user name selectors use the directory. LeaveRequests, VehicleRequests and ServiceTrips only read the caller's own profile; these remain unchanged. Own Settings/AuthContext access remains unchanged.
- Service authorization uses timing-safe comparison; all 13 dependent functions were redeployed. APK/NBG functions were deployed with shared database rate limits, and successful NBG JSON is cached for ten minutes per isolate.
- Versions: jsPDF 4.2.1, AutoTable 5.0.9, react-router-dom 6.30.6, Zod 3.25.76 (latest available 3.x). Safe `npm audit fix` ran without force; npm lock retained and generated Bun lock removed.

## Live profiles policies
| Name | Command | Role | Rule |
|---|---|---|---|
| profiles_view | SELECT | authenticated | Own ID, Admin or HR |
| profiles_update_own | UPDATE | authenticated | Own ID |

## Verification
- Normal employee: own profiles = 1; directory = 10, exactly three permitted fields.
- Admin: profiles = 10; directory = 10.
- Anonymous: profiles and directory both return 401, no data.
- APK: ten 200 responses, eleventh 429; NBG: sixty 200 responses, sixty-first 429.
- 22 test files, 133 tests passed, including six new limit/cache/comparison tests. Latest automatic preview build: OK. A manual typecheck was not run because the platform performs validation automatically.
- Labor inspection PDF downloaded through its real admin button (39,349 bytes). Comparison PDF (141,179 bytes) and financial PDF (11,353 bytes) generated through their existing exporters in the browser; neither helper has a UI button. All begin with `%PDF-`.
- Admin's restored session reached the protected labor-inspection page. Interactive email/password login was not exercised.
- Employee page visual acceptance is incomplete: the account requires a mandatory password change. No password or employee settings were changed for testing; directory access was checked with its actual session. Chat's existing employee-table contact list is outside this request and was not changed.

## Remaining advisories
`npm audit --omit=dev`: 12 reported package findings, 0 critical, 1 high, 8 moderate, 3 low. This is not a clean security audit.
- Zod: high oversized-collection exhaustion advisory has no fixed 3.x release; requires 4.6.6+. Kept 3.x as requested rather than silently introducing a major upgrade across frontend and deployed edge schemas.
- React Router: remaining moderate backslash-redirect and SSR-hydration advisories require 7.18+. Kept latest 6.x as requested. This app is client-rendered, but the redirect advisory remains.
- ExcelJS → uuid: moderate buffer bounds advisory; npm proposes downgrading ExcelJS to 3.4.0. No incompatible downgrade performed.
- PWA/build tooling: workbox-build, glob/minimatch, rollup node-resolve/deepmerge and esbuild findings remain. These are build tooling despite appearing in the production dependency tree. No unrelated major upgrades or forced overrides added.
- Full audit additionally reports development-only findings (including test worker packages); not resolved by this scoped dependency update.

## Ignore-file limitation
The platform refused `.gitignore` edits. Existing `.env.*` and `*.local` patterns already cover `.env.local` and `.env.*.local`; explicit duplicate lines were not added. The managed `.env` was not removed or modified.