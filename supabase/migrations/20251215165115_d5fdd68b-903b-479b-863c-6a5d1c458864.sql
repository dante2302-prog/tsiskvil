-- Drop existing policy and create explicit restrictive policies for candidates table
DROP POLICY IF EXISTS "Admins and HR can manage candidates" ON public.candidates;

-- Create SELECT policy - only HR and admins can view candidates
CREATE POLICY "HR and admins can view candidates" ON public.candidates
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Create INSERT policy - only HR and admins can add candidates
CREATE POLICY "HR and admins can insert candidates" ON public.candidates
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Create UPDATE policy - only HR and admins can update candidates
CREATE POLICY "HR and admins can update candidates" ON public.candidates
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Create DELETE policy - only HR and admins can delete candidates
CREATE POLICY "HR and admins can delete candidates" ON public.candidates
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);