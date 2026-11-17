# Architecture rules

- Template verification is read-only and fails closed against a committed source/catalog baseline plus opt-in live regression tests; never automatically refresh the baseline or apply repairs, because drift must be reviewed rather than silently trusted.

- Monthly payroll generation persists through a service-only conditional upsert RPC; finalized rows and their pension side effects are skipped atomically, so concurrent approval/payment cannot be overwritten.
- Backup table validation is shared by manual/scheduled export and restore; restore validates the entire payload before writing and never changes audit/role rows, preventing partial allowlist bypass.
- Edge handlers use the shared safe-error boundary to mask exception/provider payloads while preserving status and stable codes; generated MCP tools mask errors in source, because their entrypoint is regenerated.
- Zod v4 validates forms and MCP schemas; reinstall frontend dependencies after Deno checks if Deno redirects SDK links to incompatible schema packages.

- Ticket AI analysis is read-only; each reviewed update requires an expiring HMAC action identifier bound to caller and ticket, and explicit Admin/HR confirmation executes through the caller's RLS client.
- Signify email recipients and links come from stored requests; verified initiator/Admin/HR authorization and exact HTTPS host validation precede delivery, while signing-request inserts require Admin/HR.
- Request triggers normalize trip/expense inserts and budget decision fields; leave/overtime/business-trip self-approval is blocked and finalized overtime/trip edits require Admin/HR, preventing client-forged decisions.

- Public points RPCs enforce Admin/HR or verified service-role authorization; automatic gamification triggers use a non-public owner-only implementation so employee workflows retain awards without a callable bypass.
- Employee auth linking requires confirmed email and an unassigned user_id; confirmation lifecycle handling never overwrites an existing owner, and employee-ID lookup prioritizes an existing UUID link.

- Employee registration checks email/personal-ID conflicts before auth creation and returns a localized 409; it never deletes matching employee rows, preserving dependent records.

- Account-management handlers use shared verified-role guards before mutations: non-admins cannot act on Admin/HR targets or register privileged roles; reset handlers send recovery emails and never return credentials, preventing HR privilege escalation.

- Legacy /index redirects to Employee Portal; page-level Suspense stays inside Layout, and cursor frames run only for active fine-pointer motion, so navigation chrome stays visible and idle/touch devices do no cursor animation work.

- Support tickets authorize ownership with verified user UUID text; email is display-only, and a database trigger limits non-Admin/HR edits to title/description while trusted service workflows may resolve tickets.

- Colleague display reads use authenticated-only profiles_directory (id, full_name, avatar_url); own profile reads/updates stay on profiles, so display names never require access to private rows.
- Public APK/NBG reads await the shared database limiter before upstream/cache access; NBG caches only successful JSON for ten minutes per isolate, so caching never bypasses request limits.
- Service-token authorization uses the shared timing-safe digest comparison, so privileged bypass checks do not compare secret strings directly.

- Feature search indexes functional routes and explicit subfeature targets in searchCatalog; searchTab selects existing visible tabs without executing actions, so discovery never writes records.

- Immigration status and scheduled notifications use the work-permit receipt as the residence-receipt deadline anchor; recipients are resolved by employee user_id and protected user_roles, so application timing and email changes cannot shift deadlines or delivery.

- Employee migration uses a preview/mapping module and the authenticated employee-record insert path, not account registration; this avoids destructive re-registration and unsolicited email/SMS.
- Industry presets are bilingual static definitions applied additively to existing departments, positions and schedule templates; retries reuse existing items and never replace company settings or assign shifts to staff.- RS.ge integration is file export (Excel/CSV) built client-side; the database stores only an export log, never submissions, until official API access exists.
- External partner APIs (Smart Academy, FindMe) are called only through edge-function proxies with path whitelists; partner keys live in secrets and end-user partner tokens stay in sessionStorage, never in the database.
- Load testing runs read-only PostgREST requests from the admin-only load-test-runner edge function in batches of at most 50 virtual users per call with deadline-bounded waits; only complete measurements go to load_test_runs, and runner failures are inconclusive rather than capacity failures, so tests never mutate real data or misrepresent missing measurements.
- Enterprise API: external systems call the enterprise-sync edge function with hashed x-api-key keys (admin-created, scope read/write); only non-sensitive employee fields are exposed so ERP sync never leaks salary or IDs.
- Privileged edge functions (payroll, contracts, CV analysis, demo provisioning, AI HR documents) authorize via _shared/authz.ts: actor and roles come from the verified JWT plus user_roles, record/template access is checked with the caller's RLS-scoped client, so request-body IDs cannot bypass permissions; AI HR document generation permits only Admin/Central HR users, never anonymous or service bypass calls.
- Branch isolation uses RESTRICTIVE branch_isolation policies: admin and hr_manager (central HR) bypass, everyone else is limited to get_user_branches(); approval decisions block self-approval via trigger. Role/branch checks inside policies are wrapped in SELECT subqueries so they run once per query, not per row, keeping list reads fast under load.
- Group hours pools: shift creation is hard-blocked by a DB trigger, as are manual attendance entries made by someone other than the employee (dept managers may enter attendance only for their own department), while self check-in (mobile) is never blocked and only records breaches + admin/HR alerts, so staff can always clock in and reports stay truthful.
- Manager-entered overtime is capped by actual attendance via actual_overtime_for() and a BEFORE trigger on overtime_requests (employee self-requests exempt); violation alerts go through report_overtime_violation RPC because a raised exception would roll back in-trigger notifications.
- Department managers' logout shows team members still checked in (get_team_still_in_office) for per-person overtime agree/disagree; answers go to overtime_presence_acknowledgments and are informational only (never block sign-out, never create overtime or affect payroll).
- Background endpoints use _shared/cronAuth.ts before privileged work; cron jobs invoke a whitelisted SQL dispatcher with service-only runtime configuration, synchronized by the admin-only configure-background-jobs endpoint, so no secret or project JWT is embedded in new migrations.
- Recovery requests send only Auth recovery links to explicitly allowed origins; batch auth deletion checks self/remaining admins and a serialized role-removal trigger protects the last admin.
- Demo login must fail closed until a separately isolated read-only demo dataset is available; hiding demo controls or moving a password server-side is not data isolation.
- Shared rate limiting uses a service-only atomic database RPC with fixed windows and fails closed; all callers await it so separate function instances share counters. Trusted ingress must overwrite CF headers and append the final trusted XFF hop.
- Public pricing/enterprise inquiry inserts go only through validated, rate-limited edge functions; direct client inserts are revoked, and notification failure does not turn a persisted enterprise inquiry into a retryable save failure.
- Spreadsheet imports use ExcelJS and shared 5 MB / 5000-data-row validation; the compatibility adapter preserves existing workbook APIs without reintroducing SheetJS.
- npm package-lock.json is the frontend dependency lock; .npmrc retains legacy peer resolution for existing dependency conflicts, and Docker runs the application typecheck before building.
- Backend HR/auth URLs are excluded from service-worker runtime caching; asset caches are same-origin only.
- Edge request schemas stay beside their handlers and are imported by Vitest via a Zod alias so tests validate the actual deployed rules.
- custom_roles, company_features and organization_info are readable directly only by Admin/HR (features: Admin only); everyone else uses narrow SECURITY DEFINER helpers (get_enabled_features, is_feature_enabled, get_organization_display_name, get_my_custom_roles) so staff never see full config rows.
- Scheduled background jobs are named bg-<function>, run in UTC via invoke_background_job, and every job function is wrapped with _shared/cronRunLog.ts so each run (incl. unauthorized) lands in cron_run_log for the admin Background jobs tab.
- Scheduled notifications carry a notifications.dedupe_key (job:type:subject:recipient:Tbilisi-date) with a unique index and are inserted via _shared/notifyOnce.ts (or ON CONFLICT DO NOTHING in SQL), so re-running a job the same day never duplicates messages or SMS.
- auto-checkout runs every 30 min and closes only check_out IS NULL rows past shift end + grace (overnight shifts end next day; shift_schedules → work_schedules → employee custom times), with a 16-hour fallback, so active shifts are never cut short.
- Production manualChunks never isolate React or React-dependent libraries (UI, forms, animation, query); only heavy self-contained libs get manual chunks, because split React chunks caused a circular-load blank page.
- The payroll hourly-rate divisor comes from companies.hourly_rate_method ; client and edge function compute it identically so payroll totals agree.
- Leave balances: leave_balances totals are computed by a DB trigger; available balance = imported remaining minus approved/pending requests created after imported_at (shared src/lib/leaveBalance.ts), so imports never double-count requests.
