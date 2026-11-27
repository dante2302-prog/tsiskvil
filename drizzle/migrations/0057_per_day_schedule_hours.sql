ALTER TABLE public.schedule_templates ADD COLUMN IF NOT EXISTS day_schedules jsonb;
COMMENT ON COLUMN public.schedule_templates.day_schedules IS 'Optional per-weekday overrides: {"friday":{"start":"09:00","end":"13:00","break":0}}';

CREATE OR REPLACE FUNCTION public.template_planned_hours(_template_id uuid, _date date)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t record; dk text; d jsonb; s time; e time; b numeric;
BEGIN
  SELECT * INTO t FROM schedule_templates WHERE id=_template_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  dk := lower(trim(to_char(_date,'FMday')));
  IF t.work_days IS NOT NULL AND array_length(t.work_days,1) > 0 AND NOT (dk = ANY(t.work_days)) THEN RETURN 0; END IF;
  d := t.day_schedules -> dk;
  IF d IS NOT NULL AND d ? 'start' AND d ? 'end' THEN
    s := (d->>'start')::time; e := (d->>'end')::time; b := coalesce((d->>'break')::numeric,0);
  ELSE
    s := t.start_time; e := t.end_time; b := CASE WHEN coalesce(t.no_break,false) THEN 0 ELSE coalesce(t.break_duration,0) END;
  END IF;
  IF s IS NULL OR e IS NULL THEN RETURN NULL; END IF;
  RETURN greatest(0, extract(epoch FROM (e-s))/3600.0 + CASE WHEN e<s THEN 24 ELSE 0 END - b/60.0);
END $$;
REVOKE EXECUTE ON FUNCTION public.template_planned_hours(uuid,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.template_planned_hours(uuid,date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.actual_overtime_for(_employee_id uuid, _date date)
RETURNS TABLE(worked_hours numeric, planned_hours numeric, max_overtime numeric, has_movement boolean, has_open_entry boolean, first_in time, last_out time)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE w numeric := 0; p numeric; mv boolean := false; op boolean := false; fi time; lo time; r record; tid uuid;
BEGIN
  FOR r IN SELECT check_in, check_out, coalesce(break_duration,0) b FROM attendance
           WHERE employee_id=_employee_id AND date=_date AND deleted_at IS NULL AND check_in IS NOT NULL LOOP
    mv := true;
    IF fi IS NULL OR r.check_in < fi THEN fi := r.check_in; END IF;
    IF r.check_out IS NULL THEN op := true;
    ELSE
      IF lo IS NULL OR r.check_out > lo THEN lo := r.check_out; END IF;
      w := w + greatest(0, (extract(epoch FROM (r.check_out - r.check_in))/3600.0
            + CASE WHEN r.check_out < r.check_in THEN 24 ELSE 0 END) - r.b/60.0);
    END IF;
  END LOOP;
  SELECT sum((extract(epoch FROM (end_time-start_time))/3600.0 + CASE WHEN end_time<start_time THEN 24 ELSE 0 END) - coalesce(break_duration,0)/60.0)
    INTO p FROM shift_schedules WHERE employee_id=_employee_id AND shift_date=_date;
  IF p IS NULL THEN
    SELECT template_id INTO tid FROM work_schedules
      WHERE employee_id=_employee_id AND template_id IS NOT NULL AND effective_from <= _date AND (effective_to IS NULL OR effective_to >= _date)
      ORDER BY effective_from DESC LIMIT 1;
    IF tid IS NULL THEN SELECT work_schedule_id INTO tid FROM employees WHERE id=_employee_id; END IF;
    IF tid IS NOT NULL THEN p := public.template_planned_hours(tid, _date); END IF;
  END IF;
  p := coalesce(p, 8);
  RETURN QUERY SELECT round(w,2), round(p,2), round(greatest(0, w-p),2), mv, op, fi, lo;
END $$;