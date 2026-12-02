ALTER TABLE public.overtime_requests ADD COLUMN manager_decision text, ADD COLUMN manager_reviewed_by uuid, ADD COLUMN manager_reviewed_at timestamptz;
CREATE OR REPLACE FUNCTION public.guard_overtime_two_stage()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor uuid := auth.uid(); privileged boolean; review_changed boolean; self_request boolean;
BEGIN
  IF actor IS NULL THEN RETURN NEW; END IF;
  privileged := public.has_role(actor,'admin') OR public.has_role(actor,'hr_manager');
  IF TG_OP='INSERT' THEN
    NEW.manager_decision := NULL; NEW.manager_reviewed_by := NULL; NEW.manager_reviewed_at := NULL;
    RETURN NEW;
  END IF;
  review_changed := NEW.manager_decision IS DISTINCT FROM OLD.manager_decision OR NEW.manager_reviewed_by IS DISTINCT FROM OLD.manager_reviewed_by OR NEW.manager_reviewed_at IS DISTINCT FROM OLD.manager_reviewed_at;
  self_request := OLD.user_id=actor OR EXISTS (SELECT 1 FROM public.employees WHERE id=OLD.employee_id AND user_id=actor);
  IF review_changed THEN
    IF self_request OR NOT public.has_role(actor,'department_manager') OR NOT public.is_department_manager_of(OLD.employee_id) OR OLD.status <> 'pending' THEN
      RAISE EXCEPTION 'OVERTIME_REVIEW_FORBIDDEN' USING ERRCODE='42501';
    END IF;
    IF NEW.manager_decision IS NULL OR NEW.manager_decision NOT IN ('confirmed','rejected') THEN
      RAISE EXCEPTION 'OVERTIME_REVIEW_INVALID' USING ERRCODE='42501';
    END IF;
    IF (to_jsonb(NEW)-ARRAY['manager_decision','manager_reviewed_by','manager_reviewed_at','updated_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['manager_decision','manager_reviewed_by','manager_reviewed_at','updated_at']) THEN
      RAISE EXCEPTION 'OVERTIME_REVIEW_FIELDS_ONLY' USING ERRCODE='42501';
    END IF;
    NEW.manager_reviewed_by := actor; NEW.manager_reviewed_at := now();
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT privileged OR self_request THEN RAISE EXCEPTION 'OVERTIME_FINAL_DECISION_FORBIDDEN' USING ERRCODE='42501'; END IF;
    IF NEW.status IN ('approved','rejected') THEN
      IF OLD.manager_decision IS NULL OR OLD.manager_reviewed_by IS NULL OR OLD.manager_reviewed_at IS NULL THEN
        RAISE EXCEPTION 'OVERTIME_MANAGER_REVIEW_REQUIRED' USING ERRCODE='42501';
      END IF;
      NEW.approved_by := actor; NEW.approved_at := now();
    END IF;
  ELSIF NEW.approved_by IS DISTINCT FROM OLD.approved_by OR NEW.approved_at IS DISTINCT FROM OLD.approved_at THEN
    RAISE EXCEPTION 'OVERTIME_DECISION_METADATA_FORBIDDEN' USING ERRCODE='42501';
  END IF;
  IF NOT privileged AND NOT review_changed THEN
    RAISE EXCEPTION 'OVERTIME_REVIEW_FIELDS_ONLY' USING ERRCODE='42501';
  END IF;
  IF privileged AND OLD.status='pending' AND (NEW.employee_id,NEW.work_date,NEW.hours,NEW.start_time,NEW.end_time,NEW.overtime_type,NEW.reason) IS DISTINCT FROM (OLD.employee_id,OLD.work_date,OLD.hours,OLD.start_time,OLD.end_time,OLD.overtime_type,OLD.reason) THEN
    NEW.manager_decision := NULL; NEW.manager_reviewed_by := NULL; NEW.manager_reviewed_at := NULL;
    IF NEW.status IN ('approved','rejected') THEN RAISE EXCEPTION 'OVERTIME_MANAGER_REVIEW_REQUIRED' USING ERRCODE='42501'; END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_overtime_two_stage() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER b_overtime_two_stage BEFORE INSERT OR UPDATE ON public.overtime_requests FOR EACH ROW EXECUTE FUNCTION public.guard_overtime_two_stage();
ALTER POLICY "Managers can update overtime requests" ON public.overtime_requests TO authenticated USING ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')) OR ((SELECT public.has_role(auth.uid(),'department_manager')) AND public.is_department_manager_of(employee_id))) WITH CHECK ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')) OR ((SELECT public.has_role(auth.uid(),'department_manager')) AND public.is_department_manager_of(employee_id)));
ALTER POLICY "Users can view their own overtime requests" ON public.overtime_requests TO authenticated USING (user_id=(SELECT auth.uid()) OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id=employee_id AND e.user_id=(SELECT auth.uid())) OR (SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')) OR ((SELECT public.has_role(auth.uid(),'department_manager')) AND public.is_department_manager_of(employee_id)));