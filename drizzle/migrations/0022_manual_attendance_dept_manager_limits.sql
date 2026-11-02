DROP POLICY IF EXISTS "attendance_dept_manager_manage" ON public.attendance;
CREATE POLICY "attendance_dept_manager_manage" ON public.attendance
  FOR ALL TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'department_manager'::app_role)) AND public.is_department_manager_of(employee_id))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'department_manager'::app_role)) AND public.is_department_manager_of(employee_id));

CREATE OR REPLACE FUNCTION public.enforce_group_manual_attendance_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g record; _lim numeric; _others numeric; _new numeric; _self uuid;
BEGIN
  -- Only manual entries by another user are limited; own (mobile) check-ins and system jobs are never blocked.
  IF auth.uid() IS NULL OR NEW.check_in IS NULL OR NEW.deleted_at IS NOT NULL THEN RETURN NEW; END IF;
  SELECT user_id INTO _self FROM public.employees WHERE id = NEW.employee_id;
  IF _self IS NOT NULL AND _self = auth.uid() THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.check_in IS NOT DISTINCT FROM OLD.check_in AND NEW.check_out IS NOT DISTINCT FROM OLD.check_out
     AND NEW.date = OLD.date AND NEW.employee_id = OLD.employee_id THEN RETURN NEW; END IF;
  _new := CASE WHEN NEW.check_out IS NOT NULL THEN public.span_hours(NEW.check_in, NEW.check_out) ELSE
    COALESCE((SELECT SUM(public.span_hours(s.start_time, s.end_time, s.break_duration)) FROM public.shift_schedules s
              WHERE s.employee_id = NEW.employee_id AND s.shift_date = NEW.date), 8) END;
  FOR g IN SELECT group_id FROM public.employee_group_members WHERE employee_id = NEW.employee_id LOOP
    _lim := public.group_limit_for(g.group_id, NEW.date);
    CONTINUE WHEN _lim IS NULL;
    SELECT COALESCE(SUM(CASE WHEN a.check_out IS NOT NULL THEN public.span_hours(a.check_in, a.check_out)
        ELSE COALESCE((SELECT SUM(public.span_hours(s.start_time, s.end_time, s.break_duration)) FROM public.shift_schedules s
                       WHERE s.employee_id = a.employee_id AND s.shift_date = NEW.date), 8) END), 0)
      INTO _others
    FROM public.attendance a JOIN public.employee_group_members m ON m.employee_id = a.employee_id
    WHERE m.group_id = g.group_id AND a.date = NEW.date AND a.check_in IS NOT NULL AND a.deleted_at IS NULL
      AND (TG_OP = 'INSERT' OR a.id <> NEW.id);
    IF _others + _new > _lim THEN
      RAISE EXCEPTION 'GROUP_LIMIT_EXCEEDED:%', trim(to_char(_lim,'FM999990.##')) USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_group_manual_attendance_limit ON public.attendance;
CREATE TRIGGER trg_enforce_group_manual_attendance_limit
  BEFORE INSERT OR UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.enforce_group_manual_attendance_limit();