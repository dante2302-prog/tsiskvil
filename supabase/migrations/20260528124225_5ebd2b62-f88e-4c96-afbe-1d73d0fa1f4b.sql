
-- Make get_user_primary_branch safe to call as DEFAULT (returns null gracefully)
CREATE OR REPLACE FUNCTION public.default_branch_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_branch_id uuid;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    SELECT public.get_user_primary_branch(auth.uid()) INTO v_branch_id;
  END IF;
  IF v_branch_id IS NULL THEN
    SELECT id INTO v_branch_id FROM public.branches WHERE is_primary = true LIMIT 1;
  END IF;
  RETURN v_branch_id;
END;
$$;

DO $$
DECLARE
  t text;
  tbls text[] := ARRAY[
    'employees','departments','positions','job_descriptions',
    'attendance','lateness_records','employee_schedules',
    'leave_requests','overtime_requests','business_trip_requests',
    'expense_requests','vehicle_requests',
    'payroll','payroll_runs','payroll_details','compensation',
    'salary_history','employee_deductions',
    'candidates','job_vacancies','job_board_postings',
    'assets','contracts','documents',
    'performance_reviews','employee_evaluations','employee_goals','objectives',
    'tasks','projects'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='branch_id') THEN
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN branch_id SET DEFAULT public.default_branch_id()', t);
    END IF;
  END LOOP;
END $$;
