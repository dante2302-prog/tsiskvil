-- Add UPDATE policy for document signatures
-- Allow employees to sign their own documents
CREATE POLICY "Users can sign their own documents"
ON public.document_signatures
FOR UPDATE
TO authenticated
USING (employee_id = get_current_employee_id())
WITH CHECK (employee_id = get_current_employee_id());