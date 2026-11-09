CREATE OR REPLACE FUNCTION public.soft_delete_record(p_table_name text, p_record_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public.restore_deleted_record(p_table_name text, p_record_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public.award_points_internal(_employee_id uuid, _amount integer, _reason_type text, _reason text DEFAULT NULL, _reference_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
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
$function$;
REVOKE ALL ON FUNCTION public.award_points_internal(uuid,integer,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.award_points_internal(uuid,integer,text,text,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.award_points(_employee_id uuid, _amount integer, _reason_type text, _reason text DEFAULT NULL, _reference_id uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
BEGIN
 IF auth.uid() IS NULL THEN
  IF COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501'; END IF;
 ELSIF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 PERFORM public.award_points_internal(_employee_id,_amount,_reason_type,_reason,_reference_id);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.award_points(uuid,integer,text,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.award_points(uuid,integer,text,text,uuid) TO authenticated,service_role;
-- Preserve automatic awards through the non-public implementation; do not allow
-- direct employee calls to bypass the public award_points authorization guard.
DO $migration$
DECLARE f record;
BEGIN
 FOR f IN SELECT p.oid,pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname IN ('gamify_goal_completion','gamify_onboarding_completion','gamify_performance_review','gamify_recognition','gamify_task_completion','gamify_training_completion')
 LOOP
  EXECUTE replace(f.definition,'public.award_points(','public.award_points_internal(');
 END LOOP;
END;
$migration$;
CREATE OR REPLACE FUNCTION public.get_user_email_by_id(target_user_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
DECLARE user_email text;
BEGIN
 IF auth.uid() IS NULL OR (target_user_id IS DISTINCT FROM auth.uid() AND NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))) THEN
  RAISE EXCEPTION 'მოთხოვნის დამუშავება ვერ მოხერხდა' USING ERRCODE='42501';
 END IF;
 SELECT email INTO user_email FROM auth.users WHERE id=target_user_id;
 RETURN user_email;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.set_ai_cache(text,text,text,jsonb,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.set_ai_cache(text,text,text,jsonb,text,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.log_login_with_anomaly_check(p_user_id uuid,p_email text,p_ip_address text,p_user_agent text,p_country text DEFAULT NULL,p_city text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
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
$function$;
CREATE OR REPLACE FUNCTION public.handle_new_employee_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $function$
BEGIN
 IF NEW.email_confirmed_at IS NULL THEN RETURN NEW; END IF;
 INSERT INTO public.employees(id,user_id,full_name,email,position,status,hire_date,created_at,updated_at)
 VALUES(gen_random_uuid(),NEW.id,COALESCE(NEW.raw_user_meta_data->>'full_name',NEW.email),NEW.email,'თანამშრომელი','active',CURRENT_DATE,NOW(),NOW())
 ON CONFLICT(email) DO UPDATE SET user_id=EXCLUDED.user_id WHERE public.employees.user_id IS NULL;
 RETURN NEW;
END;
$function$;
CREATE TRIGGER on_auth_employee_email_confirmed AFTER UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL)
EXECUTE FUNCTION public.handle_new_employee_signup();
CREATE OR REPLACE FUNCTION public.get_current_employee_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $function$
 SELECT e.id FROM public.employees e
 WHERE e.user_id=auth.uid() OR (e.user_id IS NULL AND EXISTS (
  SELECT 1 FROM auth.users u WHERE u.id=auth.uid() AND u.email_confirmed_at IS NOT NULL AND e.email=u.email::text
 ))
 ORDER BY (e.user_id=auth.uid()) DESC NULLS LAST,e.id LIMIT 1;
$function$;