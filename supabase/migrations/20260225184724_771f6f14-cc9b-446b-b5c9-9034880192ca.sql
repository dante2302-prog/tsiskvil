
-- Fix: replace ALL policy with specific INSERT, UPDATE, DELETE policies  
DROP POLICY IF EXISTS "Admin and HR can manage projects" ON public.projects;

CREATE POLICY "Admin and HR can insert projects" ON public.projects
  FOR INSERT TO authenticated 
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role) OR
    has_role(auth.uid(), 'department_manager'::app_role)
  );

CREATE POLICY "Admin and HR can update projects" ON public.projects
  FOR UPDATE TO authenticated 
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role) OR
    has_role(auth.uid(), 'department_manager'::app_role)
  );

CREATE POLICY "Admin and HR can delete projects" ON public.projects
  FOR DELETE TO authenticated 
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role) OR
    has_role(auth.uid(), 'department_manager'::app_role)
  );
