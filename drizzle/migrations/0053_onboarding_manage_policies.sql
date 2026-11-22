GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_onboarding TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.onboarding_task_completion TO authenticated;
GRANT ALL ON public.employee_onboarding TO service_role;
CREATE POLICY "HR and admins can create onboarding" ON public.employee_onboarding FOR INSERT TO authenticated
  WITH CHECK ((SELECT has_role(auth.uid(),'admin'::app_role)) OR (SELECT has_role(auth.uid(),'hr_manager'::app_role)));
CREATE POLICY "HR and admins can update onboarding" ON public.employee_onboarding FOR UPDATE TO authenticated
  USING ((SELECT has_role(auth.uid(),'admin'::app_role)) OR (SELECT has_role(auth.uid(),'hr_manager'::app_role)))
  WITH CHECK ((SELECT has_role(auth.uid(),'admin'::app_role)) OR (SELECT has_role(auth.uid(),'hr_manager'::app_role)));
CREATE POLICY "HR and admins can delete onboarding" ON public.employee_onboarding FOR DELETE TO authenticated
  USING ((SELECT has_role(auth.uid(),'admin'::app_role)) OR (SELECT has_role(auth.uid(),'hr_manager'::app_role)));