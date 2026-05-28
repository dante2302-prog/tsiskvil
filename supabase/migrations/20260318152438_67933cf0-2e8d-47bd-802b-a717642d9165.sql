-- 1. Remove privilege escalation: drop policy allowing any user to self-assign HR role
DROP POLICY IF EXISTS "Users can self-assign HR" ON public.user_roles;

-- 2. Remove public exposure of lateness records: drop the permissive SELECT policy with USING(true)
DROP POLICY IF EXISTS "lateness_select_policy" ON public.lateness_records;