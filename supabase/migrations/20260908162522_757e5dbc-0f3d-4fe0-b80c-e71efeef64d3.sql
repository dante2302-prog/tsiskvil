
CREATE POLICY "HR can view google drive settings" ON public.integration_settings
FOR SELECT TO authenticated
USING (provider = 'google_drive' AND has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "HR can insert google drive settings" ON public.integration_settings
FOR INSERT TO authenticated
WITH CHECK (provider = 'google_drive' AND has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "HR can update google drive settings" ON public.integration_settings
FOR UPDATE TO authenticated
USING (provider = 'google_drive' AND has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (provider = 'google_drive' AND has_role(auth.uid(), 'hr_manager'::app_role));
