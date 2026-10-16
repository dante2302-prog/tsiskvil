# Roadmap — Strategy Guideline Gap Closure

## Current request: Competitor migration and industry templates
- [ ] Add Excel/CSV employee migration with column mapping, validation, duplicate protection and import results.
- [ ] Add hotel, clinic and retail organization/schedule presets using existing permission rules.
- [ ] Test parsing and preset rules; verify authenticated screens without modifying production records.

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
