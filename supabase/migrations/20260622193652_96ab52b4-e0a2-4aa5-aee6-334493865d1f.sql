
-- Security definer: is current user the department manager of a given employee
CREATE OR REPLACE FUNCTION public.is_department_manager_of(_employee_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employees emp
    JOIN public.departments d ON d.name = emp.department
    JOIN public.employees mgr ON mgr.id = d.manager_id
    WHERE emp.id = _employee_id
      AND mgr.user_id = auth.uid()
  );
$$;

-- Allow department manager to manage work_schedules of their subordinates
DROP POLICY IF EXISTS "Managers manage own dept work schedules" ON public.work_schedules;
CREATE POLICY "Managers manage own dept work schedules"
ON public.work_schedules
FOR ALL
TO authenticated
USING (public.is_department_manager_of(employee_id))
WITH CHECK (public.is_department_manager_of(employee_id));

-- Trigger to lock leave_requests after approval/rejection (non admin/hr)
CREATE OR REPLACE FUNCTION public.prevent_modify_finalized_leave()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_privileged boolean;
BEGIN
  is_privileged := public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager');

  IF is_privileged THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('approved','rejected') THEN
      RAISE EXCEPTION 'დადასტურებული/უარყოფილი განცხადების წაშლა შეუძლებელია';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('approved','rejected') AND NEW.status = OLD.status THEN
      RAISE EXCEPTION 'დადასტურებული/უარყოფილი განცხადების შეცვლა შეუძლებელია';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_modify_finalized_leave ON public.leave_requests;
CREATE TRIGGER trg_prevent_modify_finalized_leave
BEFORE UPDATE OR DELETE ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.prevent_modify_finalized_leave();
