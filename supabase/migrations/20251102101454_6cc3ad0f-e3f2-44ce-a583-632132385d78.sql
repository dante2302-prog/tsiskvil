-- Restrict signing to the recipient employee only
-- 1) Remove broad admin/HR policy that allowed signing
DROP POLICY IF EXISTS "Admins and HR can manage all signatures" ON public.document_signatures;

-- 2) Ensure admins/HR can still view, create requests, and delete if needed
CREATE POLICY "Admins and HR can view all signatures"
ON public.document_signatures
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR can create signature requests"
ON public.document_signatures
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR can delete signatures"
ON public.document_signatures
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));