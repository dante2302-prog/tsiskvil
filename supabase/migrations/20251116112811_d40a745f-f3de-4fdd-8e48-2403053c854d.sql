-- Drop existing policies
DROP POLICY IF EXISTS "Admins and HR can manage objectives" ON public.objectives;
DROP POLICY IF EXISTS "Admins and HR can manage key results" ON public.key_results;

-- Create separate policies for objectives
CREATE POLICY "Admins and HR can insert objectives"
  ON public.objectives
  FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admins and HR can update objectives"
  ON public.objectives
  FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admins and HR can delete objectives"
  ON public.objectives
  FOR DELETE
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Create separate policies for key_results
CREATE POLICY "Admins and HR can insert key results"
  ON public.key_results
  FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admins and HR can update key results"
  ON public.key_results
  FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admins and HR can delete key results"
  ON public.key_results
  FOR DELETE
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );