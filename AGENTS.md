# Architecture rules

- Feature search indexes functional routes and explicit subfeature targets in searchCatalog; searchTab selects existing visible tabs without executing actions, so discovery never writes records.

- Immigration status and scheduled notifications use the work-permit receipt as the residence-receipt deadline anchor; recipients are resolved by employee user_id and protected user_roles, so application timing and email changes cannot shift deadlines or delivery.

- Employee migration uses a preview/mapping module and the authenticated employee-record insert path, not account registration; this avoids destructive re-registration and unsolicited email/SMS.
- Industry presets are bilingual static definitions applied additively to existing departments, positions and schedule templates; retries reuse existing items and never replace company settings or assign shifts to staff.- RS.ge integration is file export (Excel/CSV) built client-side; the database stores only an export log, never submissions, until official API access exists.
- External partner APIs (Smart Academy, FindMe) are called only through edge-function proxies with path whitelists; partner keys live in secrets and end-user partner tokens stay in sessionStorage, never in the database.
- Load testing runs read-only PostgREST requests from the admin-only load-test-runner edge function in batches of at most 50 virtual users per call with deadline-bounded waits; only complete measurements go to load_test_runs, and runner failures are inconclusive rather than capacity failures, so tests never mutate real data or misrepresent missing measurements.
- Enterprise API: external systems call the enterprise-sync edge function with hashed x-api-key keys (admin-created, scope read/write); only non-sensitive employee fields are exposed so ERP sync never leaks salary or IDs.
- Privileged edge functions (payroll, contracts, CV analysis, demo provisioning, AI HR documents) authorize via _shared/authz.ts: actor and roles come from the verified JWT plus user_roles, record/template access is checked with the caller's RLS-scoped client, so request-body IDs cannot bypass permissions; AI HR document generation permits only Admin/Central HR users, never anonymous or service bypass calls.
- Branch isolation uses RESTRICTIVE branch_isolation policies: admin and hr_manager (central HR) bypass, everyone else is limited to get_user_branches(); approval decisions block self-approval via trigger.
