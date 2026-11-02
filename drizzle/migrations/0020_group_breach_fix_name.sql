CREATE OR REPLACE FUNCTION public.detect_group_capacity_breach()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g record; u record; _name text; _emp text;
BEGIN
  IF NEW.check_in IS NULL OR NEW.deleted_at IS NOT NULL THEN RETURN NEW; END IF;
  BEGIN
    FOR g IN SELECT m.group_id FROM public.employee_group_members m WHERE m.employee_id = NEW.employee_id LOOP
      SELECT * INTO u FROM public.group_hours_used(g.group_id, NEW.date);
      CONTINUE WHEN u.limit_hours IS NULL OR u.actual_hours <= u.limit_hours;
      INSERT INTO public.group_capacity_breaches(group_id, breach_date, employee_id, limit_hours, actual_hours)
      VALUES (g.group_id, NEW.date, NEW.employee_id, u.limit_hours, u.actual_hours)
      ON CONFLICT (group_id, breach_date, employee_id) DO UPDATE SET actual_hours = EXCLUDED.actual_hours;
      IF TG_OP = 'INSERT' THEN
        SELECT name INTO _name FROM public.employee_groups WHERE id = g.group_id;
        SELECT COALESCE(full_name, '') INTO _emp FROM public.employees WHERE id = NEW.employee_id;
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