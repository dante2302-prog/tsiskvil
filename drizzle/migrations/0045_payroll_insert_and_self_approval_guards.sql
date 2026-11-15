CREATE OR REPLACE FUNCTION public.payroll_insert_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF NEW.status IN ('approved', 'paid') THEN
      RAISE EXCEPTION 'Payroll must be reviewed before finalization' USING ERRCODE = '42501';
    END IF;
    NEW.approved_by := NULL;
    NEW.approved_at := NULL;
    NEW.paid_at := NULL;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.payroll_insert_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER payroll_insert_guard_trg BEFORE INSERT ON public.payroll
  FOR EACH ROW EXECUTE FUNCTION public.payroll_insert_guard();

CREATE OR REPLACE FUNCTION public.payroll_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _reopen boolean := coalesce(current_setting('talentos.payroll_reopen', true), '') = 'on';
  _priv boolean := public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager');
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status IN ('approved','paid') THEN
      RAISE EXCEPTION 'Finalized payroll cannot be deleted' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'approved'
     AND EXISTS (SELECT 1 FROM public.employees WHERE id = NEW.employee_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Self-approval of payroll is not allowed' USING ERRCODE = '42501';
  END IF;

  IF OLD.status IN ('approved','paid') AND NOT _reopen THEN
    IF NOT (OLD.status = 'approved' AND NEW.status = 'paid' AND _priv) THEN
      RAISE EXCEPTION 'Finalized payroll is locked' USING ERRCODE = '42501';
    END IF;
    IF (NEW.base_salary, NEW.bonuses, NEW.deductions, NEW.net_salary, NEW.gross_salary, NEW.overtime_hours, NEW.holiday_overtime_hours, NEW.employee_id, NEW.month, NEW.year)
       IS DISTINCT FROM
       (OLD.base_salary, OLD.bonuses, OLD.deductions, OLD.net_salary, OLD.gross_salary, OLD.overtime_hours, OLD.holiday_overtime_hours, OLD.employee_id, OLD.month, OLD.year) THEN
      RAISE EXCEPTION 'Finalized payroll amounts are locked' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved','paid') THEN
    IF NEW.status = 'approved' OR OLD.approved_by IS NULL THEN
      NEW.approved_by := auth.uid();
      NEW.approved_at := now();
    ELSE
      NEW.approved_by := OLD.approved_by;
      NEW.approved_at := OLD.approved_at;
    END IF;
  ELSIF NEW.status NOT IN ('approved','paid') THEN
    NULL;
  ELSE
    NEW.approved_by := OLD.approved_by;
    NEW.approved_at := OLD.approved_at;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.payroll_guard() FROM PUBLIC, anon, authenticated;