
-- Add scheduling support to employee_history
ALTER TABLE public.employee_history
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'applied',
  ADD COLUMN IF NOT EXISTS applied_at timestamptz,
  ADD COLUMN IF NOT EXISTS new_branch_id uuid REFERENCES public.branches(id),
  ADD COLUMN IF NOT EXISTS previous_branch_id uuid REFERENCES public.branches(id);

ALTER TABLE public.employee_history
  DROP CONSTRAINT IF EXISTS employee_history_status_check;
ALTER TABLE public.employee_history
  ADD CONSTRAINT employee_history_status_check CHECK (status IN ('applied','scheduled','cancelled'));

CREATE INDEX IF NOT EXISTS idx_employee_history_scheduled
  ON public.employee_history(status, effective_date)
  WHERE status = 'scheduled';

-- Function to apply due scheduled changes
CREATE OR REPLACE FUNCTION public.apply_scheduled_employee_changes()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  rec RECORD;
  v_applied int := 0;
  v_emp_user_id uuid;
  v_mgr_user_id uuid;
BEGIN
  FOR rec IN
    SELECT * FROM public.employee_history
    WHERE status = 'scheduled'
      AND effective_date <= CURRENT_DATE
    ORDER BY effective_date ASC
  LOOP
    UPDATE public.employees
    SET
      position    = COALESCE(rec.new_position, position),
      department  = COALESCE(rec.new_department, department),
      salary      = COALESCE(rec.new_salary, salary),
      branch_id   = COALESCE(rec.new_branch_id, branch_id),
      updated_at  = now()
    WHERE id = rec.employee_id;

    UPDATE public.employee_history
    SET status = 'applied', applied_at = now()
    WHERE id = rec.id;

    -- Notify employee and department manager
    SELECT user_id INTO v_emp_user_id FROM public.employees WHERE id = rec.employee_id;
    v_mgr_user_id := NULL;
    SELECT e.user_id INTO v_mgr_user_id
    FROM public.employees e
    WHERE e.id = public.get_employee_department_manager(rec.employee_id);

    IF v_emp_user_id IS NOT NULL THEN
      INSERT INTO public.notifications (title, message, type, target_audience, user_id)
      VALUES (
        'დაგეგმილი ცვლილება გააქტიურდა',
        'თქვენი დაგეგმილი ცვლილება ('|| rec.change_type ||') გააქტიურდა თარიღით '|| rec.effective_date,
        'general', 'specific', v_emp_user_id
      );
    END IF;

    IF v_mgr_user_id IS NOT NULL AND v_mgr_user_id <> COALESCE(v_emp_user_id, '00000000-0000-0000-0000-000000000000'::uuid) THEN
      INSERT INTO public.notifications (title, message, type, target_audience, user_id)
      VALUES (
        'თანამშრომლის დაგეგმილი ცვლილება',
        'თანამშრომლის დაგეგმილი ცვლილება ('|| rec.change_type ||') გააქტიურდა თარიღით '|| rec.effective_date,
        'general', 'specific', v_mgr_user_id
      );
    END IF;

    v_applied := v_applied + 1;
  END LOOP;

  RETURN jsonb_build_object('applied', v_applied, 'ran_at', now());
END;
$$;
