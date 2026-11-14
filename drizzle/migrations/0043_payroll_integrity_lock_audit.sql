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

CREATE OR REPLACE FUNCTION public.payroll_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.net_salary IS DISTINCT FROM OLD.net_salary
     OR NEW.base_salary IS DISTINCT FROM OLD.base_salary OR NEW.bonuses IS DISTINCT FROM OLD.bonuses
     OR NEW.deductions IS DISTINCT FROM OLD.deductions THEN
    INSERT INTO public.audit_logs(user_id, action_type, resource_type, resource_id, before_state, after_state, status, risk_level)
    VALUES (auth.uid(), 'payroll_change', 'payroll', NEW.id,
      jsonb_build_object('status', OLD.status, 'net_salary', OLD.net_salary, 'base_salary', OLD.base_salary, 'bonuses', OLD.bonuses, 'deductions', OLD.deductions),
      jsonb_build_object('status', NEW.status, 'net_salary', NEW.net_salary, 'base_salary', NEW.base_salary, 'bonuses', NEW.bonuses, 'deductions', NEW.deductions),
      'success', 'high');
  END IF;
  RETURN NULL;
END $$;

REVOKE ALL ON FUNCTION public.payroll_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.payroll_audit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS payroll_guard_trg ON public.payroll;
CREATE TRIGGER payroll_guard_trg BEFORE UPDATE OR DELETE ON public.payroll
  FOR EACH ROW EXECUTE FUNCTION public.payroll_guard();
DROP TRIGGER IF EXISTS payroll_audit_trg ON public.payroll;
CREATE TRIGGER payroll_audit_trg AFTER UPDATE ON public.payroll
  FOR EACH ROW EXECUTE FUNCTION public.payroll_audit();

CREATE OR REPLACE FUNCTION public.reopen_payroll(_payroll_id uuid, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only admins can reopen payroll' USING ERRCODE = '42501';
  END IF;
  IF coalesce(length(trim(_reason)), 0) < 3 THEN
    RAISE EXCEPTION 'Reason required';
  END IF;
  PERFORM set_config('talentos.payroll_reopen', 'on', true);
  UPDATE public.payroll SET status = 'pending', approved_by = NULL, approved_at = NULL, paid_at = NULL
   WHERE id = _payroll_id AND status IN ('approved','paid');
  IF NOT FOUND THEN RAISE EXCEPTION 'Payroll not finalized or not found'; END IF;
  PERFORM set_config('talentos.payroll_reopen', 'off', true);
  INSERT INTO public.audit_logs(user_id, action_type, resource_type, resource_id, details, status, risk_level)
  VALUES (auth.uid(), 'payroll_reopen', 'payroll', _payroll_id, jsonb_build_object('reason', left(_reason, 500)), 'success', 'high');
END $$;
REVOKE ALL ON FUNCTION public.reopen_payroll(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reopen_payroll(uuid, text) TO authenticated;

ALTER TABLE public.pension_payments
  ADD CONSTRAINT pension_payments_employee_period_key UNIQUE (employee_id, period_month, period_year);

ALTER TABLE public.payroll ADD CONSTRAINT payroll_net_nonnegative CHECK (net_salary >= 0) NOT VALID;
ALTER TABLE public.payroll ADD CONSTRAINT payroll_base_nonnegative CHECK (base_salary >= 0) NOT VALID;
ALTER TABLE public.payroll ADD CONSTRAINT payroll_amounts_two_decimals CHECK (
  net_salary = round(net_salary, 2) AND base_salary = round(base_salary, 2)
  AND coalesce(bonuses,0) = round(coalesce(bonuses,0), 2) AND coalesce(deductions,0) = round(coalesce(deductions,0), 2)
  AND coalesce(gross_salary,0) = round(coalesce(gross_salary,0), 2)) NOT VALID;