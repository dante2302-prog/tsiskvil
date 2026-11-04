# Roadmap — Strategy Guideline Gap Closure

## Current request: Uploaded edge-function security fixes
- [ ] Replace password-reset passwords with recovery links and validate redirect origins.
- [ ] Authenticate ten background functions and repair schedules with secret-backed headers.
- [ ] Prevent destructive duplicate registration and protect self/last-admin deletion.
- [ ] Fail closed on Signify keys and validate enterprise inquiries with configured recipient.
- [ ] Remove client demo credentials and ensure demo cannot access real data or write.
- [ ] Run targeted security tests and deployed checks; report changed functions and missing configuration.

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
