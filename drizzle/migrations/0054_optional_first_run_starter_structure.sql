CREATE OR REPLACE FUNCTION public.seed_tenant_defaults(p_company_id uuid, p_user_id uuid, p_include_starter_structure boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $function$
DECLARE
  v_branch_id uuid;
  v_year integer := EXTRACT(YEAR FROM CURRENT_DATE)::integer;
  v_result jsonb;
  v_template_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = p_company_id AND created_by = p_user_id)
     OR NOT public.has_role(p_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;
  IF p_include_starter_structure IS NULL THEN
    RAISE EXCEPTION 'Starter structure choice is required' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('tenant-starter:' || p_company_id::text, 0));
  IF p_include_starter_structure THEN
    v_result := public.seed_tenant_defaults(p_company_id, p_user_id);
    v_branch_id := (v_result->>'branch_id')::uuid;
    -- Reusable definitions only: never create staff, employee onboarding or completion rows.
    IF NOT EXISTS (SELECT 1 FROM public.onboarding_templates) THEN
      INSERT INTO public.onboarding_templates (name, description, position_type, duration_days, is_active, created_by)
      VALUES ('თანამშრომლის ადაპტაცია / Employee orientation', 'საერთო ადაპტაცია / General orientation', 'general', 30, true, p_user_id)
      RETURNING id INTO v_template_id;
      INSERT INTO public.onboarding_tasks (template_id, title, task_type, assigned_to_role, due_days, is_mandatory, order_index) VALUES
        (v_template_id, 'დოკუმენტების გაცნობა / Review documents', 'document', 'employee', 1, true, 0),
        (v_template_id, 'გუნდის გაცნობა / Meet the team', 'meeting', 'hr_manager', 3, true, 1),
        (v_template_id, 'უსაფრთხოების სწავლება / Security training', 'training', 'employee', 7, true, 2),
        (v_template_id, 'პირველი თვის შეფასება / First-month review', 'meeting', 'hr_manager', 30, true, 3);
      INSERT INTO public.onboarding_templates (name, description, position_type, duration_days, is_active, created_by)
      VALUES ('IT გუნდის ადაპტაცია / IT team orientation', 'ტექნიკური გუნდის ადაპტაცია / Technical team orientation', 'IT', 30, true, p_user_id)
      RETURNING id INTO v_template_id;
      INSERT INTO public.onboarding_tasks (template_id, title, task_type, assigned_to_role, due_days, is_mandatory, order_index) VALUES
        (v_template_id, 'სამუშაო გარემოს მომზადება / Prepare workspace', 'task', 'employee', 1, true, 0),
        (v_template_id, 'წვდომების განხილვა / Review access', 'meeting', 'hr_manager', 2, true, 1),
        (v_template_id, 'ტექნიკური სწავლება / Technical training', 'training', 'employee', 7, true, 2),
        (v_template_id, 'პირველი თვის შეფასება / First-month review', 'meeting', 'hr_manager', 30, true, 3);
      INSERT INTO public.onboarding_templates (name, description, position_type, duration_days, is_active, created_by)
      VALUES ('გაყიდვების ადაპტაცია / Sales orientation', 'გაყიდვების გუნდის ადაპტაცია / Sales team orientation', 'sales', 30, true, p_user_id)
      RETURNING id INTO v_template_id;
      INSERT INTO public.onboarding_tasks (template_id, title, task_type, assigned_to_role, due_days, is_mandatory, order_index) VALUES
        (v_template_id, 'პროდუქტის გაცნობა / Product introduction', 'training', 'employee', 1, true, 0),
        (v_template_id, 'გაყიდვების პროცესის გაცნობა / Review sales process', 'training', 'employee', 3, true, 1),
        (v_template_id, 'გუნდთან შეხვედრა / Team meeting', 'meeting', 'hr_manager', 7, true, 2),
        (v_template_id, 'პირველი თვის შეფასება / First-month review', 'meeting', 'hr_manager', 30, true, 3);
    END IF;
  ELSE
    -- Minimal baseline; optional organization/schedule/onboarding definitions remain empty.
    SELECT id INTO v_branch_id FROM public.branches ORDER BY is_primary DESC, created_at LIMIT 1;
    IF v_branch_id IS NULL THEN
      INSERT INTO public.branches (name, name_en, code, city, is_primary, is_active)
      VALUES ('მთავარი ოფისი', 'Head Office', 'HQ', 'თბილისი', true, true) RETURNING id INTO v_branch_id;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.leave_types) THEN
      INSERT INTO public.leave_types (name, name_en, days_allowed, requires_approval, is_paid, color, created_by) VALUES
        ('ანაზღაურებადი შვებულება', 'Paid leave', 24, true, true, '#4f46e5', p_user_id),
        ('ანაზღაურების გარეშე', 'Unpaid leave', 15, true, false, '#64748b', p_user_id),
        ('საავადმყოფო', 'Sick leave', 40, true, true, '#ef4444', p_user_id),
        ('დეკრეტული შვებულება', 'Maternity leave', 183, true, true, '#ec4899', p_user_id),
        ('სასწავლო შვებულება', 'Study leave', 10, true, false, '#0ea5e9', p_user_id),
        ('ოჯახური გარემოებები', 'Family leave', 5, true, true, '#f59e0b', p_user_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.public_holidays) THEN
      INSERT INTO public.public_holidays (name, holiday_date, is_recurring, year, is_active, created_by, branch_id)
      SELECT h.name, make_date(v_year,h.month,h.day), true, v_year, true, p_user_id, v_branch_id
      FROM (VALUES ('ახალი წელი',1,1),('ბედობა',1,2),('შობა',1,7),('ნათლისღება',1,19),('დედის დღე',3,3),('ქალთა საერთაშორისო დღე',3,8),('ეროვნული ერთიანობის დღე',4,9),('ფაშიზმზე გამარჯვების დღე',5,9),('წმ. ანდრია პირველწოდებულის დღე',5,12),('დამოუკიდებლობის დღე',5,26),('მარიამობა',8,28),('სვეტიცხოვლობა',10,14),('გიორგობა',11,23)) h(name,month,day);
    END IF;
    INSERT INTO public.company_features (company_id, feature_key, is_enabled, enabled_by)
    SELECT p_company_id, fd.feature_key, true, p_user_id FROM public.feature_definitions fd
    WHERE NOT EXISTS (SELECT 1 FROM public.company_features cf WHERE cf.company_id=p_company_id AND cf.feature_key=fd.feature_key);
  END IF;
  RETURN jsonb_build_object('branch_id', v_branch_id, 'seeded', true, 'starter_structure', p_include_starter_structure);
END;
$function$;
REVOKE ALL ON FUNCTION public.seed_tenant_defaults(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seed_tenant_defaults(uuid, uuid, boolean) TO service_role;