CREATE TABLE public.overtime_presence_acknowledgments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  manager_user_id uuid NOT NULL DEFAULT auth.uid(),
  decision text NOT NULL CHECK (decision IN ('agree','disagree')),
  check_in_time time,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, work_date, manager_user_id)
);
GRANT SELECT, INSERT, UPDATE ON public.overtime_presence_acknowledgments TO authenticated;
GRANT ALL ON public.overtime_presence_acknowledgments TO service_role;
ALTER TABLE public.overtime_presence_acknowledgments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers record acknowledgments" ON public.overtime_presence_acknowledgments
FOR INSERT TO authenticated
WITH CHECK (manager_user_id = (SELECT auth.uid()) AND public.is_department_manager_of(employee_id));

CREATE POLICY "Managers update own acknowledgments" ON public.overtime_presence_acknowledgments
FOR UPDATE TO authenticated
USING (manager_user_id = (SELECT auth.uid()))
WITH CHECK (manager_user_id = (SELECT auth.uid()) AND public.is_department_manager_of(employee_id));

CREATE POLICY "View acknowledgments" ON public.overtime_presence_acknowledgments
FOR SELECT TO authenticated
USING (
  manager_user_id = (SELECT auth.uid())
  OR employee_id = (SELECT public.get_current_employee_id())
  OR (SELECT public.has_role(auth.uid(), 'admin'))
  OR (SELECT public.has_role(auth.uid(), 'hr_manager'))
  OR public.is_department_manager_of(employee_id)
);

CREATE OR REPLACE FUNCTION public.get_team_still_in_office()
RETURNS TABLE (employee_id uuid, full_name text, check_in time, shift_end time, work_date date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT a.employee_id,
         e.full_name,
         a.check_in,
         (SELECT s.end_time FROM public.shift_schedules s WHERE s.employee_id = a.employee_id AND s.shift_date = a.date ORDER BY s.end_time DESC LIMIT 1),
         a.date
  FROM public.attendance a
  JOIN public.employees e ON e.id = a.employee_id
  WHERE a.date = (now() AT TIME ZONE 'Asia/Tbilisi')::date
    AND a.check_in IS NOT NULL AND a.check_out IS NULL
    AND e.user_id IS DISTINCT FROM auth.uid()
    AND public.is_department_manager_of(a.employee_id)
  ORDER BY a.check_in;
$$;
REVOKE ALL ON FUNCTION public.get_team_still_in_office() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_team_still_in_office() TO authenticated;