
DROP POLICY "Users can view their own signing requests" ON public.signify_signing_requests;
DROP POLICY "Users can update their signing requests" ON public.signify_signing_requests;

CREATE POLICY "Users can view their own signing requests" ON public.signify_signing_requests
  FOR SELECT TO authenticated
  USING (
    initiated_by = auth.uid()
    OR recipient_email = auth.email()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Users can update their signing requests" ON public.signify_signing_requests
  FOR UPDATE TO authenticated
  USING (
    initiated_by = auth.uid()
    OR recipient_email = auth.email()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  );
