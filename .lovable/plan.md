# Two security fixes: signup roles and protected employee fields

## What changes for users
- New signups always get only the regular employee role. Nobody can make themselves HR or admin while signing up.
- Employees can still edit their own allowed details (phone, address, emergency contact). Only Admin/HR can change salary, bank account, personal ID, status, department, position and similar fields.
- Nobody can read a colleague's salary, bank account or personal ID through the hidden lookup anymore.

## Fix 1: signup role (new migration)
- Replace `public.handle_new_user()`: keep the profile insert as it is, always insert role `employee`, stop reading `raw_user_meta_data->>'role'`, and never call `bootstrap_admin_role`.
- `src/contexts/AuthContext.tsx`: stop sending `role` in signup `options.data`, remove the direct client insert into `user_roles`, and remove the role parameter from `signUp`.
- `src/pages/Auth.tsx`: update the `signUp` call so it no longer passes `'employee'`.
- Leave `provision-tenant` admin bootstrap untouched.

## Fix 2: protected employee fields (new migration)
1. Recreate policy `employees_update_own_basic` with `USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())`.
2. Add a `BEFORE UPDATE` trigger on `public.employees`. It skips when `auth.uid()` is null (service role) or the caller has admin/hr_manager. Otherwise it raises an error if any of these change: salary, hourly_rate, status, department, position, bank_account_number, personal_id, hire_date, employee_number, user_id, email, branch_id.
3. `REVOKE EXECUTE` on `get_employee_protected_fields(uuid)` from PUBLIC, anon and authenticated, then `DROP FUNCTION` (no remaining references).

## Verification
- Database: a new auth user with `role: admin` in metadata gets only `employee`. The function no longer exists. The new policy and trigger appear in `pg_policies` and `pg_trigger`.
- Signed in as an employee: own phone/address update works, own salary update is blocked, and the RPC call fails.
- Signed in as admin/HR: salary update works.
- Run the existing test suite. Add a small opt-in policy test for the trigger rule.
- Do not edit old migrations or change anything else.
