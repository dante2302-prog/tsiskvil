CREATE OR REPLACE FUNCTION public.guard_request_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := auth.uid();
BEGIN
  IF actor IS NULL THEN
    RETURN NEW;
  END IF;

  NEW.status := 'pending';
  NEW.approved_by := NULL;
  NEW.approved_at := NULL;

  IF NOT (
    public.has_role(actor, 'admin')
    OR public.has_role(actor, 'hr_manager')
    OR EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = NEW.employee_id AND e.user_id = actor
    )
    OR (
      TG_TABLE_NAME = 'overtime_requests'
      AND public.has_role(actor, 'department_manager')
      AND EXISTS (
        SELECT 1 FROM public.departments d
        JOIN public.employees mgr ON mgr.id = d.manager_id
        JOIN public.employees emp ON emp.department = d.name
        WHERE mgr.user_id = actor AND emp.id = NEW.employee_id
      )
    )
  ) THEN
    RAISE EXCEPTION 'სხვა თანამშრომლისთვის მოთხოვნის შექმნის უფლება არ გაქვთ' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_request_insert() FROM PUBLIC, anon, authenticated;

-- Run before attendance validation so supplied finalized statuses cannot bypass it.
CREATE TRIGGER a_request_insert_guard
BEFORE INSERT ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.guard_request_insert();
CREATE TRIGGER a_request_insert_guard
BEFORE INSERT ON public.overtime_requests
FOR EACH ROW EXECUTE FUNCTION public.guard_request_insert();