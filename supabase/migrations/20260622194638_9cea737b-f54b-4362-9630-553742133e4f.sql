
CREATE OR REPLACE FUNCTION public.attendance_assign_random_branch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  emp_branch uuid;
  fallback_branch uuid;
BEGIN
  IF NEW.branch_id IS NULL THEN
    SELECT branch_id INTO emp_branch
    FROM public.employees
    WHERE id = NEW.employee_id;

    IF emp_branch IS NOT NULL THEN
      NEW.branch_id := emp_branch;
    ELSE
      SELECT id INTO fallback_branch
      FROM public.branches
      WHERE is_active = true
      ORDER BY random()
      LIMIT 1;

      IF fallback_branch IS NOT NULL THEN
        NEW.branch_id := fallback_branch;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_attendance_assign_random_branch ON public.attendance;
CREATE TRIGGER trg_attendance_assign_random_branch
BEFORE INSERT OR UPDATE ON public.attendance
FOR EACH ROW EXECUTE FUNCTION public.attendance_assign_random_branch();
