CREATE TABLE public.system_role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role public.app_role NOT NULL,
  permission_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, permission_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_role_permissions TO authenticated;
GRANT ALL ON public.system_role_permissions TO service_role;
ALTER TABLE public.system_role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can read system role permissions" ON public.system_role_permissions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin and HR manage editable system role permissions" ON public.system_role_permissions
  FOR ALL TO authenticated
  USING (((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role))) AND role IN ('employee','department_manager'))
  WITH CHECK (((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role))) AND role IN ('employee','department_manager'));
INSERT INTO public.system_role_permissions (role, permission_key)
SELECT 'employee'::app_role, k FROM unnest(ARRAY['employee-portal','calendar','tasks','chat','help','leave-requests','overtime-requests','business-trip-requests']) k
UNION ALL
SELECT 'department_manager'::app_role, k FROM unnest(ARRAY['employee-portal','calendar','tasks','chat','help','leave-requests','overtime-requests','business-trip-requests','attendance','work-schedules','shift-schedules','leave-statistics','overtime-reports','lateness-analytics','evaluations','feedback','okr-management','announcements','organizational-structure']) k
ON CONFLICT DO NOTHING;