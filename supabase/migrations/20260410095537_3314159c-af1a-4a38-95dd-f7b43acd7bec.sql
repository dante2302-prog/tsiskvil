
-- Drop the overly permissive SELECT policy
DROP POLICY IF EXISTS "Authenticated users can view contract files" ON storage.objects;

-- Create restrictive policy: only contract owner, admin, or HR can view
CREATE POLICY "Contract owner or admin/HR can view contract files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'employee-contracts'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.contracts c
      JOIN public.employees e ON e.id = c.employee_id
      WHERE e.user_id = auth.uid()
        AND c.file_url LIKE '%' || storage.filename(name) || '%'
    )
  )
);
