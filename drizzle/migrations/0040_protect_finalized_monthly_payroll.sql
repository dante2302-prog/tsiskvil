CREATE OR REPLACE FUNCTION public.save_generated_payroll(p_record jsonb, p_pension jsonb DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  r public.payroll;
  saved_id uuid;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  r := jsonb_populate_record(NULL::public.payroll, p_record);
  IF r.employee_id IS NULL OR r.month NOT BETWEEN 1 AND 12 OR r.year NOT BETWEEN 2000 AND 2100 OR r.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Invalid payroll input' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.payroll AS current_payroll (employee_id, branch_id, month, year, base_salary, bonuses, deductions, gross_salary, net_salary, overtime_hours, holiday_overtime_hours, status, payment_date, notes)
  VALUES (r.employee_id, coalesce(r.branch_id, public.default_branch_id()), r.month, r.year, r.base_salary, r.bonuses, r.deductions, r.gross_salary, r.net_salary, r.overtime_hours, r.holiday_overtime_hours, 'pending', NULL, r.notes)
  ON CONFLICT (employee_id, month, year) DO UPDATE SET
    branch_id = EXCLUDED.branch_id, base_salary = EXCLUDED.base_salary,
    bonuses = EXCLUDED.bonuses, deductions = EXCLUDED.deductions,
    gross_salary = EXCLUDED.gross_salary, net_salary = EXCLUDED.net_salary,
    overtime_hours = EXCLUDED.overtime_hours, holiday_overtime_hours = EXCLUDED.holiday_overtime_hours,
    status = 'pending', payment_date = NULL, notes = EXCLUDED.notes
  WHERE current_payroll.status NOT IN ('approved', 'paid')
  RETURNING id INTO saved_id;
  IF saved_id IS NULL THEN RETURN false; END IF;
  IF p_pension IS NOT NULL THEN
    INSERT INTO public.pension_payments (employee_id, payment_date, period_month, period_year, employee_contribution, employer_contribution, base_salary, status, notes)
    VALUES (r.employee_id, (p_pension->>'payment_date')::date, r.month, r.year, (p_pension->>'employee_contribution')::numeric, (p_pension->>'employer_contribution')::numeric, r.base_salary, 'pending', p_pension->>'notes');
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.save_generated_payroll(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_generated_payroll(jsonb, jsonb) TO service_role;