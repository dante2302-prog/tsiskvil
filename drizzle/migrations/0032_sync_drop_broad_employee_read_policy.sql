-- Repo sync: this broad policy was already removed in the live database.
-- Idempotent: ensures fresh installs never expose other employees' salary/personal_id.
DROP POLICY IF EXISTS "Employees can view basic employee info" ON public.employees;