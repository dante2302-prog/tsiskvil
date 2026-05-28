
-- ============================================================
-- 1. FIX: support_tickets — restrict to owner + admin/HR
-- ============================================================

DROP POLICY IF EXISTS "Authenticated users can view tickets" ON public.support_tickets;
DROP POLICY IF EXISTS "Authenticated users can update tickets" ON public.support_tickets;
DROP POLICY IF EXISTS "Ticket owner or admin/HR can view tickets" ON public.support_tickets;
DROP POLICY IF EXISTS "Admin or HR can update tickets" ON public.support_tickets;

CREATE POLICY "Ticket owner or admin/HR can view tickets"
ON public.support_tickets
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()::text
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Ticket owner or admin/HR can update tickets"
ON public.support_tickets
FOR UPDATE
TO authenticated
USING (
  created_by = auth.uid()::text
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
)
WITH CHECK (
  created_by = auth.uid()::text
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

-- ============================================================
-- 2. FIX: task-files bucket — restrict to task participants
-- ============================================================

DROP POLICY IF EXISTS "Users can view files from their tasks" ON storage.objects;
DROP POLICY IF EXISTS "Task participants or admin/HR can view task files" ON storage.objects;

CREATE POLICY "Task participants or admin/HR can view task files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'task-files'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      JOIN public.employees e ON (e.id = t.assigned_to OR e.id = t.assigned_by)
      WHERE e.user_id = auth.uid()
        AND t.id::text = split_part(name, '/', 1)
    )
  )
);

-- ============================================================
-- 3. FIX: notifications — restrict to authenticated only
-- ============================================================

DROP POLICY IF EXISTS "Users can view notifications targeted to them" ON public.notifications;
DROP POLICY IF EXISTS "Authenticated users can view their notifications" ON public.notifications;

CREATE POLICY "Authenticated users can view their notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
  target_audience = 'all'
  OR user_id = auth.uid()
  OR (
    target_audience = 'management'
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'hr_manager'::app_role)
      OR public.has_role(auth.uid(), 'department_manager'::app_role)
    )
  )
);
