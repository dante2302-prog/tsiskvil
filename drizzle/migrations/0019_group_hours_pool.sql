CREATE TABLE public.employee_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.employee_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.employee_groups(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, employee_id)
);
CREATE TABLE public.employee_group_daily_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.employee_groups(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  limit_hours numeric NOT NULL DEFAULT 0 CHECK (limit_hours >= 0),
  UNIQUE (group_id, weekday)
);
CREATE TABLE public.group_capacity_breaches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.employee_groups(id) ON DELETE CASCADE,
  breach_date date NOT NULL,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  limit_hours numeric NOT NULL,
  actual_hours numeric NOT NULL,
  detected_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, breach_date, employee_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_groups, public.employee_group_members, public.employee_group_daily_limits TO authenticated;
GRANT SELECT ON public.group_capacity_breaches TO authenticated;
GRANT ALL ON public.employee_groups, public.employee_group_members, public.employee_group_daily_limits, public.group_capacity_breaches TO service_role;

ALTER TABLE public.employee_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_group_daily_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_capacity_breaches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read groups" ON public.employee_groups FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin HR manage groups" ON public.employee_groups FOR ALL TO authenticated
  USING ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')))
  WITH CHECK ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')));
CREATE POLICY "Authenticated read members" ON public.employee_group_members FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin HR manage members" ON public.employee_group_members FOR ALL TO authenticated
  USING ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')))
  WITH CHECK ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')));
CREATE POLICY "Authenticated read limits" ON public.employee_group_daily_limits FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin HR manage limits" ON public.employee_group_daily_limits FOR ALL TO authenticated
  USING ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')))
  WITH CHECK ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')));
CREATE POLICY "Admin HR read breaches" ON public.group_capacity_breaches FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')));

CREATE OR REPLACE FUNCTION public.span_hours(_s time, _e time, _break_min numeric DEFAULT 0)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT GREATEST(0, (EXTRACT(EPOCH FROM (CASE WHEN _e < _s THEN (_e - _s) + interval '24 hours' ELSE (_e - _s) END)) / 3600.0) - COALESCE(_break_min,0)/60.0)
$$;

CREATE OR REPLACE FUNCTION public.group_limit_for(_group_id uuid, _date date)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT limit_hours FROM public.employee_group_daily_limits
  WHERE group_id = _group_id AND weekday = EXTRACT(DOW FROM _date)::int
$$;

-- planned & actual hours for a group on a date
CREATE OR REPLACE FUNCTION public.group_hours_used(_group_id uuid, _date date)
RETURNS TABLE(limit_hours numeric, planned_hours numeric, actual_hours numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    public.group_limit_for(_group_id, _date),
    COALESCE((SELECT SUM(public.span_hours(s.start_time, s.end_time, s.break_duration))
      FROM public.shift_schedules s JOIN public.employee_group_members m ON m.employee_id = s.employee_id
      WHERE m.group_id = _group_id AND s.shift_date = _date), 0),
    COALESCE((SELECT SUM(
        CASE WHEN a.check_out IS NOT NULL THEN public.span_hours(a.check_in, a.check_out)
        ELSE COALESCE((SELECT SUM(public.span_hours(s.start_time, s.end_time, s.break_duration)) FROM public.shift_schedules s
                       WHERE s.employee_id = a.employee_id AND s.shift_date = _date), 8) END)
      FROM public.attendance a JOIN public.employee_group_members m ON m.employee_id = a.employee_id
      WHERE m.group_id = _group_id AND a.date = _date AND a.check_in IS NOT NULL AND a.deleted_at IS NULL), 0)
$$;
REVOKE EXECUTE ON FUNCTION public.group_hours_used(uuid, date) FROM anon;

CREATE OR REPLACE FUNCTION public.enforce_group_shift_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g record; _lim numeric; _planned numeric; _new numeric;
BEGIN
  _new := public.span_hours(NEW.start_time, NEW.end_time, NEW.break_duration);
  FOR g IN SELECT group_id FROM public.employee_group_members WHERE employee_id = NEW.employee_id LOOP
    _lim := public.group_limit_for(g.group_id, NEW.shift_date);
    CONTINUE WHEN _lim IS NULL;
    SELECT COALESCE(SUM(public.span_hours(s.start_time, s.end_time, s.break_duration)),0) INTO _planned
    FROM public.shift_schedules s JOIN public.employee_group_members m ON m.employee_id = s.employee_id
    WHERE m.group_id = g.group_id AND s.shift_date = NEW.shift_date
      AND (TG_OP = 'INSERT' OR s.id <> NEW.id);
    IF _planned + _new > _lim THEN
      RAISE EXCEPTION 'GROUP_LIMIT_EXCEEDED:%', trim(to_char(_lim,'FM999990.##')) USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_enforce_group_shift_limit BEFORE INSERT OR UPDATE OF start_time, end_time, shift_date, employee_id, break_duration
  ON public.shift_schedules FOR EACH ROW EXECUTE FUNCTION public.enforce_group_shift_limit();

CREATE OR REPLACE FUNCTION public.detect_group_capacity_breach()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g record; u record; _name text; _emp text; _inserted int;
BEGIN
  IF NEW.check_in IS NULL OR NEW.deleted_at IS NOT NULL THEN RETURN NEW; END IF;
  BEGIN
    FOR g IN SELECT m.group_id FROM public.employee_group_members m WHERE m.employee_id = NEW.employee_id LOOP
      SELECT * INTO u FROM public.group_hours_used(g.group_id, NEW.date);
      CONTINUE WHEN u.limit_hours IS NULL OR u.actual_hours <= u.limit_hours;
      INSERT INTO public.group_capacity_breaches(group_id, breach_date, employee_id, limit_hours, actual_hours)
      VALUES (g.group_id, NEW.date, NEW.employee_id, u.limit_hours, u.actual_hours)
      ON CONFLICT (group_id, breach_date, employee_id) DO UPDATE SET actual_hours = EXCLUDED.actual_hours;
      GET DIAGNOSTICS _inserted = ROW_COUNT;
      IF TG_OP = 'INSERT' THEN
        SELECT name INTO _name FROM public.employee_groups WHERE id = g.group_id;
        SELECT COALESCE(first_name || ' ' || last_name, '') INTO _emp FROM public.employees WHERE id = NEW.employee_id;
        INSERT INTO public.notifications(title, message, type, target_audience, user_id, link)
        SELECT 'კრიტიკული: ჯგუფის ლიმიტი გადაჭარბდა',
          'ჯგუფი „' || _name || '“ (' || NEW.date || '): ' || round(u.actual_hours,1) || ' / ' || round(u.limit_hours,1) || ' სთ. ზედმეტად შემოვიდა: ' || _emp,
          'warning', 'specific', ur.user_id, '/group-capacity-report'
        FROM (SELECT DISTINCT user_id FROM public.user_roles WHERE role IN ('admin','hr_manager')) ur;
      END IF;
    END LOOP;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'group capacity check failed: %', SQLERRM;
  END;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_detect_group_capacity_breach AFTER INSERT OR UPDATE OF check_in, check_out
  ON public.attendance FOR EACH ROW EXECUTE FUNCTION public.detect_group_capacity_breach();