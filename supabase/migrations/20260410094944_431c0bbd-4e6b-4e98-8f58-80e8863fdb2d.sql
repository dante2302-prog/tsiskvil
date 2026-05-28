
-- 1. Fix attendance_devices: restrict SELECT to admin/HR only (remove public access)
DROP POLICY IF EXISTS "Anyone can view active devices" ON public.attendance_devices;

CREATE POLICY "Only admin and HR can view devices"
ON public.attendance_devices
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

-- 2. Fix employee-contracts storage: restrict upload/delete to admin/HR
DROP POLICY IF EXISTS "Admin and HR can upload contract files" ON storage.objects;
DROP POLICY IF EXISTS "Admin and HR can delete contract files" ON storage.objects;

CREATE POLICY "Admin and HR can upload contract files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'employee-contracts'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  )
);

CREATE POLICY "Admin and HR can delete contract files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'employee-contracts'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  )
);

-- 3. Fix user_roles enumeration: remove blanket authenticated policy
DROP POLICY IF EXISTS "authenticated_view_user_roles" ON public.user_roles;
