-- Replace ALL-policies with explicit per-action policies for tn_job_sync
DROP POLICY IF EXISTS "Admins and HR manage tn_job_sync" ON public.tn_job_sync;

CREATE POLICY "Admins and HR insert tn_job_sync"
ON public.tn_job_sync FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR update tn_job_sync"
ON public.tn_job_sync FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR delete tn_job_sync"
ON public.tn_job_sync FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Same for tn_application_sync
DROP POLICY IF EXISTS "Admins and HR manage tn_application_sync" ON public.tn_application_sync;

CREATE POLICY "Admins and HR insert tn_application_sync"
ON public.tn_application_sync FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR update tn_application_sync"
ON public.tn_application_sync FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR delete tn_application_sync"
ON public.tn_application_sync FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));