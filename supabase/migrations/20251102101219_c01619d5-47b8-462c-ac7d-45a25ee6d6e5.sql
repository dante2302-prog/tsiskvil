-- Drop the restrictive policies
DROP POLICY IF EXISTS "Admins and HR can view all signatures" ON public.document_signatures;
DROP POLICY IF EXISTS "Admins and HR can create signature requests" ON public.document_signatures;
DROP POLICY IF EXISTS "Admins and HR can delete signatures" ON public.document_signatures;

-- Restore full admin/HR access including signing ability
CREATE POLICY "Admins and HR can manage all signatures"
ON public.document_signatures
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));