# Roadmap — Strategy Guideline Gap Closure

## Current request: Roster matrix
- [x] Replace the central calendar with a bilingual roster matrix: 7/14-day and month periods, sticky employee column, cell editing, daily totals and filtered Excel export.
- [x] Preserve schedule tools in side panels and existing access/shift constraints. Day off confirms removal of planned shifts only; unassigned cells are not misrepresented as recorded rest days.
- [x] 26 tests pass; signed-in create/reload/read-back and confirmed removal on an existing synthetic employee, cross-month navigation, department/position filters, empty/reset, exported workbook contents, sticky column, mobile editor bounds, English/dark mode and build OK verified. Temporary shift removed; attendance/payroll unchanged.

## Current request: Schedule department/position search
- [x] Add combined department, position and text search with reset; scope matrix, shift list and statistics to matching employees.
- [x] Add independent assignment filters with department-dependent positions and clear stale selections.
- [x] Six focused tests pass; signed-in real department/position matrix filtering, empty search, reset, independent assignment selection clearing, Georgian/English labels and mobile overflow checks verified. Build OK; no shifts or staff records changed.

## Current request: Employee archive and two-sided contracts
- [x] Add Admin/HR dismissal flow linked to offboarding, an inactive-employee archive tab and safe reactivation without deleting history.
- [x] Add a selectable internal employer/director signer before employee signature; keep both signatures immutable and show them on the A4 preview.
- [x] 304 tests and typecheck pass; rollback-only live checks passed for wrong/early signer rejection, ordered two-sided signing, tamper protection, ten dismissal tasks and reactivation. Signed-in Georgian/English desktop/mobile dialogs verified without page errors or horizontal overflow; real browser final submissions were not run and no real staff records changed.

## Current request: Ready-to-use remixes
- [x] Document existing setup, password and onboarding invariants in TEMPLATE.md referenced by root AGENTS.md; committed security baseline unchanged (seven existing source differences still require separate review).
- [x] Add optional first-run schedules, departments, positions and three reusable onboarding templates; legacy helper, triggers, policies and source business records unchanged.
- [x] 30 tests pass, including actual committed seed functions on disposable PostgreSQL; real source setup locked and signed-in onboarding dialog opens. Georgian desktop/English mobile setup simulation verifies opt-out request and nine-character rejection; no page errors/overflow and build OK.
- [ ] Verify actual first-admin/company creation and persisted starter data through a new Remix UI — blocked on an isolated copy; source admins/data will not be cleared to manufacture a fresh install.

## Current request: Interactive onboarding guide
- [x] Add 25 bilingual steps in five phases, user-scoped local progress, Admin/HR access, checklist controls and minimizable guide bar.
- [x] Integrate launcher and sidebar highlights without changing business data; 11 rule tests pass and real signed-in start/complete/skip/reload/minimize/pause/reset flow verified on desktop/mobile without page errors or horizontal overflow.

## Current request: Employee profile reminders
- [x] Add secure employee reminders with Admin/HR management, own-employee read access, bilingual profile UI, due-status tracking and idempotent in-app notifications.
- [x] Twelve focused tests and Deno check pass; signed-in create/read/complete/delete, own-profile read-only mode, English, dark mode and mobile layout verified. Temporary data removed; scheduled delivery was not invoked and no external messages were sent.

## Current request: Bento employee profile
- [x] Replaced the employee header and main information tab with responsive bilingual Bento cards, circular leave balance, career/contract summaries and protected financial details; existing workflows and access rules preserved.
- [x] Verified the real admin flow from employee quick preview, history/contracts tabs, desktop/mobile layouts with no horizontal overflow, English/Georgian content, dark mode, masked sensitive data and build success; no payroll, approval or backend changes.

## Current request: Expense/trip approval guards
- [x] Migration 0049 protects budget approval metadata/threshold, normalizes authenticated trip/expense inserts, blocks business-trip self-approval and nonprivileged finalized edits; UI, formulas, RLS and reimbursement updates unchanged.
- [x] 43 tests passed: 25 actual trigger-behavior tests using deployed definitions/attachments against isolated synthetic PostgreSQL rows, plus 18 existing deployed-rule regressions. Actual application RLS/session/UI creation-to-payment flow not exercised; no real staff requests or notifications changed.

## Current request: Leave/overtime insert guards
- [x] Migration 0048 forces authenticated inserts to pending and clears decision metadata; requires own employee except Admin/HR and UUID-linked department managers creating overtime for their team. Manager helper, RLS, attendance limits and service inserts unchanged.
- [x] 18 deployed SQL predicate/security regression tests passed. Real inserts and full user request flows were not exercised; no staff requests or notifications were created.

## Current request: Leave/overtime decision guards
- [x] Migration 0047 blocks self-approval on leave/overtime and protects all finalized overtime updates/deletes except Admin/HR, including status changes; manager helper and existing leave finalization unchanged.
- [x] 36 tests passed, deployed triggers/ACLs and SQL predicates verified; build OK. Real request updates/deletes and full user approval flows were not exercised.

## Current request: Payroll payment sequencing
- [x] Migration 0046 replaces payroll_guard only: approval required before user payment; own approval/payment blocked; reopen and service paths unchanged.
- [x] Four read-only deployed-rule tests passed, including SQL evaluation of pending-to-paid rejection and approved/service/reopen cases; build OK. Real payroll was not changed and a full payment flow was not exercised.

## Current request: Scoped payroll security
- [x] Migration 0045 applied: user insert-finalization and self-approval guards; existing payment flow preserved.
- [x] Round manual persisted amounts and expose negative-amount skips with bilingual warnings.
- [x] 23 focused tests passed; deployed definitions/trigger confirmed; handler deployed; authenticated warning UI verified with a simulated response. Behavioral rollback tests were unavailable through the read-only query interface; no real payroll generation or approval was executed.

## Current request: Separately isolated demo
- [x] Define a separate-project, synthetic-data, read-only demo plan; keep production demo login fail-closed.
- [ ] Provision and verify an independent demo Cloud project — blocked on the user creating a Remix and identifying the new project.
- [ ] Seed synthetic data, enforce read-only access and disable external side effects in that project — depends on the isolated project.
- [ ] Verify guest read/write boundaries, publish the demo and connect the production demo button — depends on the isolated project and verified published URL.

## Current request: Security hardening batch 7
- [x] Validate same-origin post-login redirects; real signed-in external redirect falls back to / and internal /database-backup opens, with zero page errors.
- [x] Router 7.18.5, Zod 4.6.7 and compatible form resolver installed; ExcelJS stays on latest stable 4.4.0. ExcelJS's upstream uuid advisory remains (only v4 UUID generation used); no unsafe downgrade/override applied.
- [x] Skip approved/paid payroll atomically and report skipped counts; service-only RPC tested against real rows in a rolled-back transaction: both finalized statuses unchanged, pending update works, skipped pensions unchanged.
- [x] Enforce backup allowlists for manual/scheduled exports and whole restore payload; real admin requests reject five sensitive tables/unlisted names and mixed audit_logs/user_roles restore, while departments export succeeds.
- [x] Invalid encryption keys fail closed; 32-byte base64/hex keys accepted in regression tests.
- [x] SUPPORT_EMAIL saved securely and used as recipient; real email delivery not exercised to avoid unsolicited messages.
- [x] All 70 ordinary handlers deployed with generic error boundary; MCP query errors masked in source and manifest regenerated (three tools). MCP revision requires republishing; existing services/auth unchanged.
- [x] 228 tests passed (16 unrelated opt-in skipped), three targeted Deno checks passed, automatic build OK. Full monthly production processing and scheduled backup writes not executed to avoid altering real payroll/backups; live rollback/HTTP boundary tests verified instead.

## Current request: Confirmed AI actions and edge-function permissions
- [x] Return read-only ticket proposals; Admin/HR apply expiring signed caller/ticket-bound action IDs through caller-scoped writes and fixed table/field/operation validation. Real admin analysis kept a temporary ticket open, explicit Apply closed it and read-back confirmed; temporary ticket removed.
- [x] Restrict channel notifications to Admin/HR, escape Telegram text and enforce shared per-user limits (5/minute).
- [x] Authorize Signify emails, validate exact HTTPS signing hosts and restrict only signing-request INSERT in a new migration; live policy confirmed.
- [x] Require assistant JWTs and enforce leave self-approval/department boundaries using existing manager helper and caller-scoped writes. Four functions deployed; anonymous/forged requests return 401; 190 tests passed (16 opt-in skipped), all four Deno checks passed.
- [ ] Real HR/department-manager leave decisions and external channel/signing email delivery remain unverified; no real staff leave records or external messages were changed for tests.

## Current request: SECURITY DEFINER authorization and signup linking
- [x] One new migration applied for soft-delete/restore allowlists, points, email lookup, AI-cache writes, login identity and confirmed signup linking; six automatic awards preserve existing rules through an owner-only implementation.
- [x] Live rollback-only employee/HR/admin/service authorization and confirmation-linking tests passed; nine deployed-definition/ACL tests plus 23 existing account tests passed, automatic build OK. Complete 60-function executable inventory and caller-check gaps in SECURITY_DEFINER_ACCESS_RESULTS.md; other functions unchanged.
- [ ] Real browser signup/confirmation and automatic gamification end-to-end remain unverified; rollback tests simulated caller context, no permanent account/data changes or actual user session mutations were performed.

## Current request: Non-destructive registration
- [x] Remove employee deletion by email/personal ID/phone; check duplicates before auth creation and return 409 with bilingual UI feedback.
- [x] 23 focused tests pass, automatic build OK, handler deployed; real authenticated duplicate returns 409/employee_already_exists and the original employee remains present. Registration form opens; full form submission/message rendering was not exercised.

## Current request: Account-management privilege boundaries
- [x] Protect admin/HR targets from non-admin reset, role changes and deletion; restrict HR registration roles. All four handlers deployed; registration now requires a verified Admin/HR caller even if no admin exists.
- [x] Replace reset password responses/UI with recovery-email confirmation; remove registration password from function response. Existing registration client-selected password behavior is unchanged.
- [x] 153 tests pass (7 opt-in skipped), four Deno handler checks pass, automatic build OK; four deployed invalid-token calls return generic 401. Authenticated recovery UI shows link-only confirmation with a mocked success response; no actual accounts, passwords or roles changed.
- [ ] Real HR/admin target-role requests and recovery email delivery/completion remain unverified: no real-account mutations or emails were performed. Recovery retains existing allowed origins/default; hosted redirect settings were not changed.

## Current request: Reduce refresh-like loading and mobile overhead
- [x] Redirect legacy /index to Employee Portal without its one-second page timer.
- [x] Disable cursor animation on touch/reduced-motion devices and stop idle animation frames.
- [x] Keep navigation chrome visible while page code loads; preserve authentication and update checks.
- [x] Authenticated 428px/1280px portal-to-messenger navigation passes: header removals 0, runtime errors 0; 135 tests pass (7 opt-in tests skipped). Automatic build OK. No claim of measured overall speedup or production service-worker reload resolution.

## Current request: Avatar storage access
- [x] Replace only named avatar policies (including live Authorized aliases); preserve restrictive photo-permission guard, all other storage policies, files and upload UI.
- [x] Four deployed-policy tests pass; actual employee upload/read/update/delete, anonymous denial, cross-owner mutation denial and admin mutations pass; existing employee-list signed images load (2/2); temporary files removed. Exact policies recorded in AVATAR_STORAGE_ACCESS_RESULTS.md.
- [ ] Employee UI upload remains blocked by mandatory password-change dialog; HR live-session mutations not exercised. No account settings or roles changed. Dashboard/chat had no signed images to test.

## Current request: Onboarding read access
- [x] Report live policies and replace only public SELECT on onboarding_tasks; no equivalent templates policy existed, so templates and personal tables remain unchanged.
- [x] Live policy tests pass (3); anonymous request returns 200/[]; admin reads and both pages render without runtime errors; post-migration policies recorded in ONBOARDING_READ_ACCESS_RESULTS.md.
- [ ] Real employee checklist and HR save/read-back cannot be exercised with existing data: tasks, templates and employee_onboarding all contain zero records; no accounts, data or write policies were changed to manufacture a test.

## Current request: Support ticket ownership
- [x] Backfill the one legacy email owner to a verified user ID and restrict creation/update rights in one migration.
- [x] Update ticket creation/display; live employee requests prove own insert/read/edit, zero other tickets and blocked spoofing/status/priority/assignee/resolution/AI/category edits. Admin create/read-back and status updates pass; 135 tests pass; temporary tickets removed.
- [ ] Employee button interaction remains blocked by the existing mandatory password-change dialog; ticket renders behind it, but no account settings were changed. AI generation and real notification delivery were not exercised.

## Current request: Profile directory and small security hardening
- [x] Switch colleague display reads to a three-field directory; synchronize profile policy and remove obsolete cron job.
- [x] Update compatible dependencies and run safe audit remediation; no critical production findings, Zod high and 11 other package findings remain under major-version constraints.
- [x] Deploy timing-safe comparison and APK/NBG database limits/cache; live endpoints return 200 below limit and 429 at 11/61 requests.
- [x] 133 tests, automatic build OK; employee/admin/anonymous data access and three PDF downloads verified. Exact results in SECURITY_PROFILE_HARDENING_RESULTS.md.
- [ ] Employee visual flow blocked by mandatory password change; no account/security settings changed for testing.
- [ ] Explicit .env.local ignore entries blocked by platform protection; existing .env.* and *.local already cover them.

## Current request: Small build-quality changes
- [x] Replace xlsx, validate 5 MB / 5000-row limits, remove Bun locks and refresh npm lockfile.
- [ ] .gitignore environment patterns blocked by platform read-only protection; .env.example added.
- [x] Typecheck/Docker gate and warnings; strict null stays off (176 diagnostics).
- [x] Narrow wildcard queries only on four pages; remove backend caching, keep asset caches same-origin.
- [x] 111 tests pass, app/node checks pass, spreadsheet round-trip verified; authenticated route checks have no page errors. Full editing/export/deployment image flows remain unverified.

## Current request: Database rate limiting and access review
- [x] Add service-only atomic database limiter, migrate all 14 shared callers, and daily 02:00 UTC cleanup.
- [x] Export 42-row pre-change broad-policy query and review nine tables without changing their policies; provide tightening proposals.
- [x] Protect inquiry inserts through validated rate-limited functions and validated text constraints; direct anon/authenticated INSERT revoked only on the two inquiry tables.
- [x] 20 focused tests pass; public pricing submission and signed-in admin read-back verified, concurrent requests limited, direct anon inserts/RPC blocked, enterprise saved without email recipient. Email delivery still waits on previously declined recipient configuration.

## Current request: Uploaded edge-function security fixes
- [x] Replace password-reset passwords with recovery links and validate the two requested redirect origins; existing reset page renders. Real email-link completion unverified; talentos.space is not in hosted redirect allow-list.
- [x] Authenticate ten background functions; new migration provides a secret-backed whitelisted dispatcher and repairs matching jobs. Generated CRON_SECRET synchronized server-to-server. Live DB has only three SQL-only jobs, no matching HTTP jobs or auto-attendance job. Historical migrations retain old project JWTs as requested (no edits to old migrations).
- [x] Prevent duplicate auth-user replacement (409) and protect self/last-admin deletion with endpoint checks and serialized role trigger.
- [ ] Enterprise recipient configuration awaits ENTERPRISE_NOTIFY_EMAIL; secure entry was declined. Signify now fails closed and enterprise input validation is deployed.
- [ ] Read-only isolated demo dataset is unavailable; client password removed, public demo-login fails closed, exposed legacy demo identity locked down. A working isolated demo is not implemented.
- [x] 24 focused security tests and two existing password tests pass (the latter run without type-check due pre-existing email dependency type conflicts); 36 deployed unauthorized checks, admin config sync, self-delete refusal and invalid input checks pass. Recovery page and return-to-login verified; no valid-user recovery email, duplicate registration, deletion or privileged background mutation executed.

## Current request: Failed 400-user load test
- [x] Inspect saved result and reproduce eight concurrent 50-user batches: 30-second realistic test returned 976 measured requests and zero errors; original invocation failure cause remains unconfirmed.
- [x] Distinguish runner failures from measured request failures; bound worker waits; deploy runner. All 18 unit tests pass and preview build OK. Signed-in simulated eight failed runner calls show inconclusive; full 400-user/60-second realistic UI run saved and read back 2,052 requests, 6 failures (0.29%), p95 95ms and pass. Original failure cause remains unconfirmed; this read-only admin-session benchmark is not a full multi-role capacity guarantee.

## Current request: AI HR document authorization
- [x] Require verified user identity and Admin/Central HR permissions before template access or AI generation; read active templates through caller-scoped access and mask internal errors.
- [x] Deploy targeted function update; 11 local role/input tests and 16 deployed authorization tests pass; signed-in Admin page renders templates, invalid input returns 400 and unknown template 404. No AI generation or production document writes performed; live employee/HR sessions not exercised.

## Current request: Complete feature search and readable cards
- [x] Cover static functional pages and visible tab subfeatures in bilingual search, without double filtering; include action synonyms pointing to their owning page.
- [x] Make category/HR tool card titles and descriptions wrap fully; remove course-card clamps.
- [x] Verify signed-in search navigation to immigration and Smart Academy; check category cards at 1280px and 390px; ten regression tests pass.

## Current request: Immigration deadline correction
- [x] Calculate residence receipt due 40 days after work permit and remind employee plus HR/admin three days beforehand.
- [x] Update daily notifications; eight unit tests and six deployed authenticated calculator checks pass; existing daily 09:00 Tbilisi schedule confirmed.
- [ ] Verify real recipient delivery: blocked until a linked non-resident employee exists; signed-in immigration page currently has no non-resident employees, so no notifications or employee records were created for testing.

## Current request: Competitor migration and industry templates
- [x] Expand industry presets with restaurant, construction, manufacturing, logistics, IT, finance, education, pharmacy, beauty and security; keep selection compatible with the expanded list.
- [x] Add Excel/CSV employee migration with column mapping, validation, duplicate protection and import results.
- [x] Add hotel, clinic and retail organization/schedule presets using existing permission rules.
- [x] Eight parsing/preset tests pass; authenticated preview and all three template selections checked without production writes. Final import/application writes are unverified under the non-destructive production audit constraint.

## Current request: UX audit critical fixes
- [x] Fix /index: broken evaluations link, stale stats, admin page enumeration.
- [x] Add inline Georgian validation errors to the employee form (phone, personal ID, salary, dates, noValidate).
- [x] Replace native confirm()/prompt() with confirmation dialogs in Payroll and LeaveRequests.
- [x] Persist search/filter state (Employees, LeaveRequests, Payroll, Tasks, Documents, WorkSchedules, ScheduleTemplates).
- [x] Add loading spinners to WorkSchedules, ShiftSchedules, ScheduleTemplates, LeaveRequests, Payroll, Tasks, Documents.
- [x] Add error state with retry to the six data-driven hub pages.
- [x] Tasks badge in sidebar, mobile breadcrumb visibility, BranchSwitcher duplicate removal, console.log cleanup.

## Current request: TalentOS UX audit
- [x] Inspect authenticated navigation and primary workflows without changing records.
- [x] Verify mobile, desktop, localization and feedback states; separate observed issues from source risks.
- [x] Deliver prioritized audit with annotated evidence, proposed layouts and staged recommendations; report explicitly excludes final record writes and unavailable employee/manager sessions.

## Current request: TalentOS UX visuals
- [x] Inventory all current functional pages and organize three complete alternatives.
- [x] Create three category maps and three matching menu mockups without changing the app.
- [x] Verify all visuals and deliver a comparison PDF plus individual images in one collection.

## Earlier roadmap (outside this request)

- [ ] Phase 1: HR Command Center — exception-first admin home page
- [ ] Phase 2: Workflow Engine — If→Then→Action tables + edge function + UI
- [ ] Phase 3: AI Copilot actions — Nina tool layer (approvals, onboarding plan, vacancy draft, reminders)
- [ ] Phase 4: Skills & Career — employee skills profile, gaps, recommended learning

## Current request: Performance & talent map
- [x] Performance score lib with renormalised weights, trend and potential (tests pass).
- [x] Performance tab on employee details + talent map page (/talent-map) with 9-box grid and role-fit mobility list.
- [x] Attendance counted only when lateness records exist; empty data now shows "—" instead of a fake 100/100.
- [x] Verified in preview: score breakdown, empty states, talent map grid render. Data-dependent placement untested until evaluations/skills data exist.
- [x] Leave balances module: leave_balances table, /leave-balances page + Excel import with name matching, request-form balance block, T-13 leave symbols (შვ/უხ/ბ)
- [x] Read-only parity-check.sql + AGENTS.md security rules

## Current request: Two-stage overtime approval
- [x] Enforce team-manager recommendation before Admin/HR final decision, preserving self-approval and branch guards; migration 0060 applied.
- [x] Add shared bilingual desktop/mobile recommendation controls; 28 tests pass, including 12 actual SQL migration tests on disposable PostgreSQL. Signed-in Admin desktop/mobile page has no runtime errors or horizontal overflow; existing finalized requests have no review actions. New pending-request controls were not exercised through the live browser; build OK.
- [ ] Full browser manager recommendation → HR final decision on a disposable request remains unverified: no authorized test manager session or suitable synthetic request is available; real staff requests were not changed.
