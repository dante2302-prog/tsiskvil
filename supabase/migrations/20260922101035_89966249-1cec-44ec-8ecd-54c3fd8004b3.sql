-- First-run tenant provisioning helpers
CREATE OR REPLACE FUNCTION public.seed_tenant_defaults(p_company_id uuid, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_branch_id uuid;
  v_year int := EXTRACT(YEAR FROM CURRENT_DATE)::int;
  v_dept_hr uuid; v_dept_fin uuid; v_dept_it uuid; v_dept_sales uuid; v_dept_ops uuid;
BEGIN
  -- 1) Primary branch
  SELECT id INTO v_branch_id FROM public.branches ORDER BY is_primary DESC, created_at LIMIT 1;
  IF v_branch_id IS NULL THEN
    INSERT INTO public.branches (name, name_en, code, city, is_primary, is_active)
    VALUES ('მთავარი ოფისი', 'Head Office', 'HQ', 'თბილისი', true, true)
    RETURNING id INTO v_branch_id;
  END IF;

  -- 2) Leave types
  IF NOT EXISTS (SELECT 1 FROM public.leave_types) THEN
    INSERT INTO public.leave_types (name, name_en, days_allowed, requires_approval, is_paid, color, created_by) VALUES
      ('ანაზღაურებადი შვებულება', 'Paid leave', 24, true, true, '#4f46e5', p_user_id),
      ('ანაზღაურების გარეშე', 'Unpaid leave', 15, true, false, '#64748b', p_user_id),
      ('საავადმყოფო', 'Sick leave', 40, true, true, '#ef4444', p_user_id),
      ('დეკრეტული შვებულება', 'Maternity leave', 183, true, true, '#ec4899', p_user_id),
      ('სასწავლო შვებულება', 'Study leave', 10, true, false, '#0ea5e9', p_user_id),
      ('ოჯახური გარემოებები', 'Family leave', 5, true, true, '#f59e0b', p_user_id);
  END IF;

  -- 3) Public holidays (Georgia)
  IF NOT EXISTS (SELECT 1 FROM public.public_holidays) THEN
    INSERT INTO public.public_holidays (name, holiday_date, is_recurring, year, is_active, created_by, branch_id) VALUES
      ('ახალი წელი', make_date(v_year,1,1), true, v_year, true, p_user_id, v_branch_id),
      ('ბედობა', make_date(v_year,1,2), true, v_year, true, p_user_id, v_branch_id),
      ('შობა', make_date(v_year,1,7), true, v_year, true, p_user_id, v_branch_id),
      ('ნათლისღება', make_date(v_year,1,19), true, v_year, true, p_user_id, v_branch_id),
      ('დედის დღე', make_date(v_year,3,3), true, v_year, true, p_user_id, v_branch_id),
      ('ქალთა საერთაშორისო დღე', make_date(v_year,3,8), true, v_year, true, p_user_id, v_branch_id),
      ('ეროვნული ერთიანობის დღე', make_date(v_year,4,9), true, v_year, true, p_user_id, v_branch_id),
      ('ფაშიზმზე გამარჯვების დღე', make_date(v_year,5,9), true, v_year, true, p_user_id, v_branch_id),
      ('წმ. ანდრია პირველწოდებულის დღე', make_date(v_year,5,12), true, v_year, true, p_user_id, v_branch_id),
      ('დამოუკიდებლობის დღე', make_date(v_year,5,26), true, v_year, true, p_user_id, v_branch_id),
      ('მარიამობა', make_date(v_year,8,28), true, v_year, true, p_user_id, v_branch_id),
      ('სვეტიცხოვლობა', make_date(v_year,10,14), true, v_year, true, p_user_id, v_branch_id),
      ('გიორგობა', make_date(v_year,11,23), true, v_year, true, p_user_id, v_branch_id);
  END IF;

  -- 4) Schedule templates
  IF NOT EXISTS (SELECT 1 FROM public.schedule_templates) THEN
    INSERT INTO public.schedule_templates (name, schedule_type, start_time, end_time, break_duration, weekly_hours, work_days, is_default, created_by) VALUES
      ('სტანდარტული 5/2 (09:00-18:00)', 'fixed', '09:00', '18:00', 60, 40, ARRAY['monday','tuesday','wednesday','thursday','friday'], true, p_user_id),
      ('ცვლა 08:00-20:00', 'shift', '08:00', '20:00', 60, 44, ARRAY['monday','tuesday','wednesday','thursday','friday','saturday'], false, p_user_id),
      ('ნახევარი განაკვეთი (10:00-14:00)', 'fixed', '10:00', '14:00', 0, 20, ARRAY['monday','tuesday','wednesday','thursday','friday'], false, p_user_id);
  END IF;

  -- 5) Departments + positions
  IF NOT EXISTS (SELECT 1 FROM public.departments) THEN
    INSERT INTO public.departments (name, name_en, is_active, created_by) VALUES ('ადამიანური რესურსები','Human Resources',true,p_user_id) RETURNING id INTO v_dept_hr;
    INSERT INTO public.departments (name, name_en, is_active, created_by) VALUES ('ფინანსები','Finance',true,p_user_id) RETURNING id INTO v_dept_fin;
    INSERT INTO public.departments (name, name_en, is_active, created_by) VALUES ('ინფორმაციული ტექნოლოგიები','IT',true,p_user_id) RETURNING id INTO v_dept_it;
    INSERT INTO public.departments (name, name_en, is_active, created_by) VALUES ('გაყიდვები','Sales',true,p_user_id) RETURNING id INTO v_dept_sales;
    INSERT INTO public.departments (name, name_en, is_active, created_by) VALUES ('ოპერაციები','Operations',true,p_user_id) RETURNING id INTO v_dept_ops;

    INSERT INTO public.positions (title, department_id, level, is_active, created_by, branch_id) VALUES
      ('HR მენეჯერი', v_dept_hr, 'senior', true, p_user_id, v_branch_id),
      ('HR სპეციალისტი', v_dept_hr, 'middle', true, p_user_id, v_branch_id),
      ('ფინანსური მენეჯერი', v_dept_fin, 'senior', true, p_user_id, v_branch_id),
      ('ბუღალტერი', v_dept_fin, 'middle', true, p_user_id, v_branch_id),
      ('სისტემური ადმინისტრატორი', v_dept_it, 'middle', true, p_user_id, v_branch_id),
      ('პროგრამისტი', v_dept_it, 'middle', true, p_user_id, v_branch_id),
      ('გაყიდვების მენეჯერი', v_dept_sales, 'senior', true, p_user_id, v_branch_id),
      ('გაყიდვების კონსულტანტი', v_dept_sales, 'junior', true, p_user_id, v_branch_id),
      ('ოპერაციების სპეციალისტი', v_dept_ops, 'middle', true, p_user_id, v_branch_id);
  END IF;

  -- 6) Enable every module for the new company
  IF p_company_id IS NOT NULL THEN
    INSERT INTO public.company_features (company_id, feature_key, is_enabled, enabled_by)
    SELECT p_company_id, fd.feature_key, true, p_user_id
    FROM public.feature_definitions fd
    WHERE NOT EXISTS (
      SELECT 1 FROM public.company_features cf
      WHERE cf.company_id = p_company_id AND cf.feature_key = fd.feature_key
    );
  END IF;

  RETURN jsonb_build_object('branch_id', v_branch_id, 'seeded', true);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.seed_tenant_defaults(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seed_tenant_defaults(uuid, uuid) TO service_role;

-- Demo data (admin only)
CREATE OR REPLACE FUNCTION public.seed_demo_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_branch uuid;
  v_emp uuid;
  v_uid uuid := auth.uid();
  v_names text[] := ARRAY['ნინო ბერიძე','გიორგი მაისურაძე','თამარ კვარაცხელია','ლევან გოგოლაძე','ანა ხurciძე','დავით ჩხეიძე','მარიამ ლომიძე','ირakli ჯაფარიძე','სოფიო ტყეშელაშვილი'];
  v_positions text[] := ARRAY['HR სპეციალისტი','ბუღალტერი','პროგრამისტი','გაყიდვების მენეჯერი','ოპერაციების სპეციალისტი','სისტემური ადმინისტრატორი','გაყიდვების კონსულტანტი','ფინანსური მენეჯერი','HR მენეჯერი'];
  v_depts text[] := ARRAY['ადამიანური რესურსები','ფინანსები','ინფორმაციული ტექნოლოგიები','გაყიდვები','ოპერაციები','ინფორმაციული ტექნოლოგიები','გაყიდვები','ფინანსები','ადამიანური რესურსები'];
  i int; d date; v_salary numeric; v_count int := 0;
BEGIN
  IF NOT public.has_role(v_uid, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT id INTO v_branch FROM public.branches ORDER BY is_primary DESC, created_at LIMIT 1;

  FOR i IN 1..9 LOOP
    IF EXISTS (SELECT 1 FROM public.employees WHERE email = 'demo' || i || '@demo.talentos') THEN
      CONTINUE;
    END IF;
    v_salary := 1200 + (i * 250);
    INSERT INTO public.employees (full_name, email, position, department, hire_date, salary, status, branch_id, created_by, phone)
    VALUES (v_names[i], 'demo' || i || '@demo.talentos', v_positions[i], v_depts[i],
            CURRENT_DATE - ((i * 90) || ' days')::interval, v_salary, 'active', v_branch, v_uid, '+9955' || lpad(i::text, 8, '0'))
    RETURNING id INTO v_emp;
    v_count := v_count + 1;

    -- last 14 days of attendance (weekdays only)
    FOR d IN SELECT generate_series(CURRENT_DATE - 13, CURRENT_DATE, '1 day')::date LOOP
      CONTINUE WHEN EXTRACT(DOW FROM d) IN (0, 6);
      INSERT INTO public.attendance (employee_id, date, check_in, check_out, status, branch_id, created_by, overtime_hours)
      VALUES (v_emp, d,
              ('09:00'::time + ((i * 3) || ' minutes')::interval)::time,
              ('18:00'::time + ((i % 3) || ' hours')::interval)::time,
              'present', v_branch, v_uid, (i % 3));
    END LOOP;

    -- previous month payroll
    INSERT INTO public.payroll (employee_id, month, year, base_salary, bonuses, deductions, net_salary, gross_salary, status, branch_id, created_by, payment_date)
    VALUES (v_emp,
            EXTRACT(MONTH FROM (CURRENT_DATE - INTERVAL '1 month'))::int,
            EXTRACT(YEAR FROM (CURRENT_DATE - INTERVAL '1 month'))::int,
            v_salary, 100, ROUND(v_salary * 0.22, 2), ROUND(v_salary * 0.78 + 100, 2), v_salary + 100,
            'paid', v_branch, v_uid, date_trunc('month', CURRENT_DATE)::date);
  END LOOP;

  RETURN jsonb_build_object('created', v_count);
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_demo_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_ids uuid[]; v_uid uuid := auth.uid();
BEGIN
  IF NOT public.has_role(v_uid, 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  SELECT array_agg(id) INTO v_ids FROM public.employees WHERE email LIKE '%@demo.talentos';
  IF v_ids IS NULL THEN RETURN jsonb_build_object('deleted', 0); END IF;
  DELETE FROM public.attendance WHERE employee_id = ANY(v_ids);
  DELETE FROM public.payroll WHERE employee_id = ANY(v_ids);
  DELETE FROM public.employees WHERE id = ANY(v_ids);
  RETURN jsonb_build_object('deleted', array_length(v_ids, 1));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.seed_demo_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_demo_data() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.clear_demo_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clear_demo_data() TO authenticated, service_role;