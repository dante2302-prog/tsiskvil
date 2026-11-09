-- Sync repo with live security fixes (idempotent). Generated from live database.

CREATE OR REPLACE FUNCTION public.award_points(_employee_id uuid, _amount integer, _reason_type text, _reason text DEFAULT NULL::text, _reference_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF auth.uid() IS NULL THEN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501'; END IF;
 ELSIF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 PERFORM public.award_points_internal(_employee_id,_amount,_reason_type,_reason,_reference_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.award_points_internal(_employee_id uuid, _amount integer, _reason_type text, _reason text DEFAULT NULL::text, _reference_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF _amount IS NULL OR _amount=0 THEN RETURN; END IF;
 INSERT INTO public.employee_points(employee_id,current_points,total_earned,total_spent,level)
 VALUES(_employee_id,GREATEST(0,_amount),GREATEST(0,_amount),CASE WHEN _amount<0 THEN -_amount ELSE 0 END,1)
 ON CONFLICT(employee_id) DO UPDATE SET
 current_points=public.employee_points.current_points+_amount,
 total_earned=public.employee_points.total_earned+GREATEST(0,_amount),
 total_spent=public.employee_points.total_spent+CASE WHEN _amount<0 THEN -_amount ELSE 0 END, updated_at=now();
 INSERT INTO public.point_transactions(employee_id,points,transaction_type,reason,reason_type,reference_id)
 VALUES(_employee_id,_amount,CASE WHEN _amount>=0 THEN 'earned' ELSE 'spent' END,COALESCE(_reason,_reason_type),_reason_type,_reference_id);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.delete_employees_permanently(p_ids uuid[])
 RETURNS TABLE(user_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_users uuid[];
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT array_agg(e.user_id) INTO v_users FROM public.employees e WHERE e.id = ANY(p_ids) AND e.user_id IS NOT NULL;
  IF auth.uid() = ANY(coalesce(v_users, '{}')) THEN
    RAISE EXCEPTION 'cannot_delete_self';
  END IF;
  -- Columns with NO ACTION references: clear them first
  UPDATE public.tasks SET reviewed_by = NULL WHERE reviewed_by = ANY(p_ids);
  UPDATE public.business_trip_requests SET hr_approved_by = NULL WHERE hr_approved_by = ANY(p_ids);
  UPDATE public.business_trip_requests SET manager_approved_by = NULL WHERE manager_approved_by = ANY(p_ids);
  UPDATE public.disciplinary_actions SET issued_by = NULL WHERE issued_by = ANY(p_ids);
  UPDATE public.employee_goals SET assigned_by = NULL WHERE assigned_by = ANY(p_ids);
  UPDATE public.employees SET secondary_manager_id = NULL WHERE secondary_manager_id = ANY(p_ids);
  UPDATE public.expense_requests SET reviewed_by = NULL WHERE reviewed_by = ANY(p_ids);
  UPDATE public.performance_reviews SET reviewer_id = NULL WHERE reviewer_id = ANY(p_ids);
  DELETE FROM public.encryption_access_log WHERE employee_id = ANY(p_ids);
  DELETE FROM public.esim_requests WHERE employee_id = ANY(p_ids);
  DELETE FROM public.onboarding_task_completion WHERE employee_id = ANY(p_ids);
  DELETE FROM public.employees WHERE id = ANY(p_ids);
  RETURN QUERY SELECT unnest(coalesce(v_users, '{}'::uuid[]));
END $function$
;

CREATE OR REPLACE FUNCTION public.get_user_email_by_id(target_user_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE user_email text;
BEGIN
 IF auth.uid() IS NULL OR (target_user_id IS DISTINCT FROM auth.uid() AND NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 SELECT email INTO user_email FROM auth.users WHERE id=target_user_id;
 RETURN user_email;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.guard_employee_protected_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_employee_signup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NEW.email_confirmed_at IS NULL THEN RETURN NEW; END IF;
 INSERT INTO public.employees(id,user_id,full_name,email,position,status,hire_date,created_at,updated_at)
 VALUES(gen_random_uuid(),NEW.id,COALESCE(NEW.raw_user_meta_data->>'full_name',NEW.email),NEW.email,'თანამშრომელი','active',CURRENT_DATE,NOW(),NOW())
 ON CONFLICT(email) DO UPDATE SET user_id=EXCLUDED.user_id WHERE public.employees.user_id IS NULL;
 RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.log_login_with_anomaly_check(p_user_id uuid, p_email text, p_ip_address text, p_user_agent text, p_country text DEFAULT NULL::text, p_city text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_anomaly_result jsonb; v_is_suspicious boolean; v_anomaly_reason text; v_login_id uuid;
BEGIN
 IF auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid() THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 v_anomaly_result:=public.check_login_anomaly(p_user_id,p_email,p_ip_address);
 v_is_suspicious:=(v_anomaly_result->>'is_suspicious')::boolean;
 v_anomaly_reason:=v_anomaly_result->>'anomaly_reason';
 INSERT INTO public.login_history(user_id,email,ip_address,user_agent,country,city,is_suspicious,anomaly_reason)
 VALUES(p_user_id,p_email,p_ip_address,p_user_agent,p_country,p_city,v_is_suspicious,v_anomaly_reason) RETURNING id INTO v_login_id;
 RETURN jsonb_build_object('login_id',v_login_id,'is_suspicious',v_is_suspicious,'anomaly_reason',v_anomaly_reason);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.restore_deleted_record(p_table_name text, p_record_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 IF p_table_name IS NULL OR p_table_name <> ALL (ARRAY['employees','documents','leave_requests','contracts','attendance','candidates']) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 EXECUTE format('UPDATE public.%I SET deleted_at = NULL WHERE id = $1 AND deleted_at IS NOT NULL',p_table_name) USING p_record_id;
 RETURN FOUND;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.save_generated_payroll(p_record jsonb, p_pension jsonb DEFAULT NULL::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.set_ai_cache(p_cache_key text, p_function_name text, p_prompt_hash text, p_response jsonb, p_model text DEFAULT NULL::text, p_ttl_hours integer DEFAULT 168)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.ai_response_cache (
    cache_key, function_name, prompt_hash, response, model, expires_at
  ) VALUES (
    p_cache_key, p_function_name, p_prompt_hash, p_response, p_model,
    now() + (p_ttl_hours || ' hours')::interval
  )
  ON CONFLICT (cache_key) DO UPDATE
  SET response = EXCLUDED.response,
      expires_at = EXCLUDED.expires_at,
      last_accessed_at = now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.soft_delete_record(p_table_name text, p_record_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 IF p_table_name IS NULL OR p_table_name <> ALL (ARRAY['employees','documents','leave_requests','contracts','attendance','candidates']) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 EXECUTE format('UPDATE public.%I SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL',p_table_name) USING p_record_id;
 RETURN FOUND;
END;
$function$
;

-- Drop leaked IDOR helper
DROP FUNCTION IF EXISTS public.get_employee_protected_fields(uuid);

-- Function grants
REVOKE ALL ON FUNCTION public.award_points(uuid,integer,text,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_points(uuid,integer,text,text,uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.award_points_internal(uuid,integer,text,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_points_internal(uuid,integer,text,text,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.delete_employees_permanently(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_employees_permanently(uuid[]) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_user_email_by_id(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_email_by_id(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.guard_employee_protected_fields() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_employee_protected_fields() TO service_role;
REVOKE ALL ON FUNCTION public.handle_new_employee_signup() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_employee_signup() TO service_role;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
REVOKE ALL ON FUNCTION public.log_login_with_anomaly_check(uuid,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_login_with_anomaly_check(uuid,text,text,text,text,text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.restore_deleted_record(text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_deleted_record(text,uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.save_generated_payroll(jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_generated_payroll(jsonb,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.set_ai_cache(text,text,text,jsonb,text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_ai_cache(text,text,text,jsonb,text,integer) TO service_role;
REVOKE ALL ON FUNCTION public.soft_delete_record(text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.soft_delete_record(text,uuid) TO authenticated, service_role;

-- Protected employee fields trigger
DROP TRIGGER IF EXISTS employees_guard_protected_fields ON public.employees;
CREATE TRIGGER employees_guard_protected_fields BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.guard_employee_protected_fields();

-- Policies
DROP POLICY IF EXISTS employees_update_own_basic ON public.employees;
CREATE POLICY employees_update_own_basic ON public.employees AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));
DROP POLICY IF EXISTS "Authenticated users can insert signing requests" ON public.signify_signing_requests;
DROP POLICY IF EXISTS "Admin HR can insert signing requests" ON public.signify_signing_requests;
CREATE POLICY "Admin HR can insert signing requests" ON public.signify_signing_requests AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((( SELECT has_role(auth.uid(), 'admin'::app_role) AS has_role) OR ( SELECT has_role(auth.uid(), 'hr_manager'::app_role) AS has_role)));
DROP POLICY IF EXISTS "Users can update their signing requests" ON public.signify_signing_requests;
CREATE POLICY "Users can update their signing requests" ON public.signify_signing_requests AS PERMISSIVE FOR UPDATE TO authenticated USING (((initiated_by = auth.uid()) OR (recipient_email = auth.email()) OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)));
DROP POLICY IF EXISTS "Users can view their own signing requests" ON public.signify_signing_requests;
CREATE POLICY "Users can view their own signing requests" ON public.signify_signing_requests AS PERMISSIVE FOR SELECT TO authenticated USING (((initiated_by = auth.uid()) OR (recipient_email = auth.email()) OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)));