# Onboarding read-access results

Only the requested public SELECT policy on `onboarding_tasks` changed. No equivalent broad SELECT policy existed on `onboarding_templates`, so that table was not changed. No INSERT/UPDATE/DELETE rules, `employee_onboarding`, `onboarding_task_completion`, or frontend files changed.

## Live pg_policies before

| tablename | policyname | cmd | roles | qual |
|---|---|---|---|---|
| employee_onboarding | Employees can view their own onboarding | SELECT | {public} | employee_id = get_current_employee_id() |
| employee_onboarding | HR and admins can view all onboarding | SELECT | {public} | has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager') |
| onboarding_task_completion | Employees can update their task completion | ALL | {public} | employee_id = get_current_employee_id() |
| onboarding_task_completion | HR can manage task completion | ALL | {public} | has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager') |
| onboarding_tasks | Anyone can view onboarding tasks | SELECT | {public} | true |
| onboarding_templates | HR and admins can manage onboarding templates | ALL | {public} | has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager') |

## Live pg_policies after

| tablename | policyname | cmd | roles | qual |
|---|---|---|---|---|
| employee_onboarding | Employees can view their own onboarding | SELECT | {public} | employee_id = get_current_employee_id() |
| employee_onboarding | HR and admins can view all onboarding | SELECT | {public} | has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager') |
| onboarding_task_completion | Employees can update their task completion | ALL | {public} | employee_id = get_current_employee_id() |
| onboarding_task_completion | HR can manage task completion | ALL | {public} | has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager') |
| onboarding_tasks | Authenticated can view onboarding tasks | SELECT | {authenticated} | true |
| onboarding_templates | HR and admins can manage onboarding templates | ALL | {public} | has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager') |

The displayed role expressions omit PostgreSQL's `::app_role` casts for readability; the live integration test asserts their exact representation.

## Verification

- Migration applied to the live database; new policy confirmed through `pg_policies`.
- Anonymous GET onboarding_tasks: HTTP 200 with `[]`. Since the table is empty, this response alone cannot prove filtering; the live policy test independently confirms that no public/anonymous SELECT policy exists.
- Signed-in admin GET onboarding_tasks and onboarding_templates: HTTP 200.
- Signed-in admin `/onboarding` and `/onboarding-templates`: empty states render, no page errors.
- Three opt-in live policy tests pass: authenticated-only task reads, unchanged HR/Admin template rules, unchanged personal-table policies.
- Automatic preview build: OK.
- Existing tasks = 0, templates = 0, employee onboarding = 0. A real employee checklist and HR edit/save/read-back remain unverified. No production records or accounts were created or altered to manufacture test data.

## Existing limitations outside this request

Templates remain HR/Admin-only, exactly as requested; employee template-name joins may therefore return null. This change does not grant employees new template access. Task write permissions are likewise unchanged.

Run the read-only integration tests with `RUN_ONBOARDING_POLICY_TESTS=1 bunx vitest run src/lib/onboardingReadAccess.test.ts`.