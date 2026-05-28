
DO $$
DECLARE
  t text;
  tbls_strict text[] := ARRAY[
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
  tbls_nullable text[] := ARRAY['announcements','public_holidays'];
BEGIN
  FOREACH t IN ARRAY tbls_strict LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='branch_id') THEN
      EXECUTE format('DROP POLICY IF EXISTS branch_isolation ON public.%I', t);
      EXECUTE format($f$
        CREATE POLICY branch_isolation ON public.%I
        AS RESTRICTIVE
        FOR ALL
        TO authenticated
        USING (
          public.has_role(auth.uid(), 'admin'::app_role)
          OR branch_id = ANY(public.get_user_branches(auth.uid()))
        )
        WITH CHECK (
          public.has_role(auth.uid(), 'admin'::app_role)
          OR branch_id = ANY(public.get_user_branches(auth.uid()))
        )
      $f$, t);
    END IF;
  END LOOP;

  FOREACH t IN ARRAY tbls_nullable LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='branch_id') THEN
      EXECUTE format('DROP POLICY IF EXISTS branch_isolation ON public.%I', t);
      EXECUTE format($f$
        CREATE POLICY branch_isolation ON public.%I
        AS RESTRICTIVE
        FOR ALL
        TO authenticated
        USING (
          public.has_role(auth.uid(), 'admin'::app_role)
          OR branch_id IS NULL
          OR branch_id = ANY(public.get_user_branches(auth.uid()))
        )
        WITH CHECK (
          public.has_role(auth.uid(), 'admin'::app_role)
          OR branch_id IS NULL
          OR branch_id = ANY(public.get_user_branches(auth.uid()))
        )
      $f$, t);
    END IF;
  END LOOP;
END $$;
