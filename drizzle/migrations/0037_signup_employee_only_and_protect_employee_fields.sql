CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'მომხმარებელი')
  )
  ON CONFLICT (id) DO NOTHING;

  -- New signups always receive only the base employee role.
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'employee')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS employees_update_own_basic ON public.employees;
CREATE POLICY employees_update_own_basic ON public.employees
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.guard_employee_protected_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.has_role(auth.uid(), 'admin')
     OR public.has_role(auth.uid(), 'hr_manager') THEN
    RETURN NEW;
  END IF;

  IF NEW.salary IS DISTINCT FROM OLD.salary
     OR NEW.hourly_rate IS DISTINCT FROM OLD.hourly_rate
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.department IS DISTINCT FROM OLD.department
     OR NEW.position IS DISTINCT FROM OLD.position
     OR NEW.bank_account_number IS DISTINCT FROM OLD.bank_account_number
     OR NEW.personal_id IS DISTINCT FROM OLD.personal_id
     OR NEW.hire_date IS DISTINCT FROM OLD.hire_date
     OR NEW.employee_number IS DISTINCT FROM OLD.employee_number
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.branch_id IS DISTINCT FROM OLD.branch_id THEN
    RAISE EXCEPTION 'Only Admin or HR can change protected employee fields'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_employee_protected_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS employees_guard_protected_fields ON public.employees;
CREATE TRIGGER employees_guard_protected_fields
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.guard_employee_protected_fields();

REVOKE EXECUTE ON FUNCTION public.get_employee_protected_fields(uuid) FROM PUBLIC, anon, authenticated;
DROP FUNCTION IF EXISTS public.get_employee_protected_fields(uuid);