-- Candidate files: only admin / central HR may upload
DROP POLICY IF EXISTS "Authenticated users can upload candidate photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload candidate resumes" ON storage.objects;
CREATE POLICY "HR can upload candidate photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'candidate-photos' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')));
CREATE POLICY "HR can upload candidate resumes" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'candidate-resumes' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')));
-- Generic documents upload: owner folder policy ("Users can upload own documents") remains
DROP POLICY IF EXISTS "Authenticated users can upload documents" ON storage.objects;

-- Admin-only configuration reads
DROP POLICY IF EXISTS wf_read ON public.workflows;
CREATE POLICY wf_read ON public.workflows FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));
DROP POLICY IF EXISTS wfr_read ON public.workflow_runs;
CREATE POLICY wfr_read ON public.workflow_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));
DROP POLICY IF EXISTS "Everyone can view SMS notification settings" ON public.sms_notification_settings;
CREATE POLICY "Admin and HR can view SMS notification settings" ON public.sms_notification_settings FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));

-- ROLLBACK (manual): recreate previous policies
-- CREATE POLICY "Authenticated users can upload candidate photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='candidate-photos' AND auth.uid() IS NOT NULL);
-- CREATE POLICY "Authenticated users can upload candidate resumes" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='candidate-resumes' AND auth.uid() IS NOT NULL);
-- CREATE POLICY "Authenticated users can upload documents" ON storage.objects FOR INSERT WITH CHECK (bucket_id='documents' AND auth.uid() IS NOT NULL);
-- wf_read / wfr_read / "Everyone can view SMS notification settings": USING (true)