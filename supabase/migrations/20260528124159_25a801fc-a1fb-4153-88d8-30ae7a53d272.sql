
-- ============================================================
-- Phase 2: Add branch_id to business tables
-- ============================================================

DO $$
DECLARE
  v_default_branch_id uuid;
  t text;
  tables_required text[] := ARRAY[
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
  tables_nullable text[] := ARRAY[
    'announcements','public_holidays'
  ];
BEGIN
  SELECT id INTO v_default_branch_id FROM public.branches WHERE is_primary = true LIMIT 1;
  IF v_default_branch_id IS NULL THEN
    SELECT id INTO v_default_branch_id FROM public.branches ORDER BY created_at ASC LIMIT 1;
  END IF;

  -- NOT NULL tables: add column, backfill, set NOT NULL, index, FK
  FOREACH t IN ARRAY tables_required LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=t)
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='branch_id') THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN branch_id uuid', t);
      EXECUTE format('UPDATE public.%I SET branch_id = %L WHERE branch_id IS NULL', t, v_default_branch_id);
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN branch_id SET NOT NULL', t);
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE RESTRICT', t, t||'_branch_id_fkey');
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (branch_id)', 'idx_'||t||'_branch_id', t);
    END IF;
  END LOOP;

  -- Nullable tables (null = all branches)
  FOREACH t IN ARRAY tables_nullable LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=t)
       AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='branch_id') THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL', t);
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (branch_id)', 'idx_'||t||'_branch_id', t);
    END IF;
  END LOOP;
END $$;

-- ============================================================
-- Auto-fill trigger function
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_branch_id_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_branch_id uuid;
BEGIN
  IF NEW.branch_id IS NULL THEN
    SELECT public.get_user_primary_branch(auth.uid()) INTO v_branch_id;
    IF v_branch_id IS NULL THEN
      SELECT id INTO v_branch_id FROM public.branches WHERE is_primary = true LIMIT 1;
    END IF;
    NEW.branch_id := v_branch_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Attach trigger to all required tables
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
    'tasks','projects','announcements'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name='branch_id') THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_set_branch_id ON public.%I', t);
      EXECUTE format('CREATE TRIGGER trg_set_branch_id BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_branch_id_on_insert()', t);
    END IF;
  END LOOP;
END $$;
