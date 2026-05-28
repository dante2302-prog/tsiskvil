-- Drop the problematic policy
DROP POLICY IF EXISTS "Employees can view their own attendance" ON public.attendance;

-- Create a security definer function to get current user's email
CREATE OR REPLACE FUNCTION public.get_current_user_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM auth.users WHERE id = auth.uid();
$$;

-- Recreate the policy using the security definer function
CREATE POLICY "Employees can view their own attendance" 
ON public.attendance 
FOR SELECT 
USING (
  employee_id IN (
    SELECT id FROM employees 
    WHERE user_id = auth.uid() 
    OR email = public.get_current_user_email()
  )
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);