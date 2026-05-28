-- Drop the old admin policy that allows all operations including signing
DROP POLICY IF EXISTS "Admins and HR can manage signatures" ON public.document_signatures;

-- Create separate policies for admins/HR: they can view and create signature requests, but NOT sign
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