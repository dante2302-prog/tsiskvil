-- Fix profiles: remove overly permissive read policy, keep the proper one but on authenticated role
DROP POLICY IF EXISTS "profiles_authenticated_read" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own or HR/admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "profiles_view" ON public.profiles
FOR SELECT TO authenticated
USING (
  auth.uid() = id
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "profiles_update_own" ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id);

REVOKE ALL ON public.profiles FROM anon;

-- Fix audit_logs: remove public role policies, keep authenticated ones
DROP POLICY IF EXISTS "Admins can view all audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Service role can insert audit logs" ON public.audit_logs;

-- Re-create insert policy for service_role only (not public)
-- Note: service_role bypasses RLS, so no explicit policy needed for it

REVOKE ALL ON public.audit_logs FROM anon;