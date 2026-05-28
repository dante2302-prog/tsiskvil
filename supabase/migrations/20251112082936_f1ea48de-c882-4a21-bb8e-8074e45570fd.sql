-- Allow anyone (including unauthenticated users) to view schedule templates for signup
DROP POLICY IF EXISTS "Anyone can view schedule templates" ON public.schedule_templates;

CREATE POLICY "Anyone can view schedule templates"
  ON public.schedule_templates 
  FOR SELECT 
  USING (true);  -- Allow both authenticated and anonymous users