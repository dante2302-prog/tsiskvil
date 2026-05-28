
-- Fix security_incidents: change from public to authenticated role
-- Drop existing policies that use public role
DROP POLICY IF EXISTS "Admins can manage security incidents" ON public.security_incidents;
DROP POLICY IF EXISTS "Anyone can report security incidents" ON public.security_incidents;
DROP POLICY IF EXISTS "Assigned users can view their incidents" ON public.security_incidents;

-- Recreate with authenticated role only
CREATE POLICY "admin_manage_security_incidents"
ON public.security_incidents
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "report_security_incidents"
ON public.security_incidents
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = reported_by);

CREATE POLICY "view_own_security_incidents"
ON public.security_incidents
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR auth.uid() = assigned_to 
  OR auth.uid() = reported_by
);
