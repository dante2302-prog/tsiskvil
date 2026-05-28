
-- 1. Make documents bucket private
UPDATE storage.buckets SET public = false WHERE id = 'documents';

-- 2. Restrict role_permissions visibility to admin/HR only
DROP POLICY IF EXISTS "Anyone can view role permissions" ON public.role_permissions;
CREATE POLICY "Admins and HR can view role permissions"
ON public.role_permissions
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 3. Restrict work_schedules visibility (own / manager / admin / HR)
DROP POLICY IF EXISTS "Anyone can view work schedules" ON public.work_schedules;
CREATE POLICY "Users can view relevant work schedules"
ON public.work_schedules
FOR SELECT
TO authenticated
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR is_manager_of_employee(auth.uid(), employee_id)
);

-- 4. Lock down realtime.messages — require authentication for all operations
ALTER TABLE IF EXISTS realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can use realtime" ON realtime.messages;
CREATE POLICY "Authenticated users can use realtime"
ON realtime.messages
FOR SELECT
TO authenticated
USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated users can broadcast" ON realtime.messages;
CREATE POLICY "Authenticated users can broadcast"
ON realtime.messages
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);
