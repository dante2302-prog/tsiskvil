CREATE OR REPLACE FUNCTION public.actual_overtime_for(_employee_id uuid, _date date)
RETURNS TABLE(worked_hours numeric, planned_hours numeric, max_overtime numeric, has_movement boolean, has_open_entry boolean, first_in time, last_out time)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE w numeric := 0; p numeric; mv boolean := false; op boolean := false; fi time; lo time; r record;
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
  p := coalesce(p, 8);
  RETURN QUERY SELECT round(w,2), round(p,2), round(greatest(0, w-p),2), mv, op, fi, lo;
END $$;
GRANT EXECUTE ON FUNCTION public.actual_overtime_for(uuid,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_overtime_vs_attendance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a record; own uuid;
BEGIN
  IF NEW.status IN ('rejected','cancelled') THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NEW.hours IS NOT DISTINCT FROM OLD.hours AND NEW.work_date=OLD.work_date AND NEW.employee_id=OLD.employee_id THEN RETURN NEW; END IF;
  SELECT user_id INTO own FROM employees WHERE id=NEW.employee_id;
  IF auth.uid() IS NULL OR own = auth.uid() THEN RETURN NEW; END IF;
  SELECT * INTO a FROM public.actual_overtime_for(NEW.employee_id, NEW.work_date);
  IF NOT a.has_movement OR a.has_open_entry OR coalesce(NEW.hours,0) > a.max_overtime + 0.001 THEN
    RAISE EXCEPTION 'OVERTIME_EXCEEDS_ACTUAL:%:%', coalesce(NEW.hours,0), a.max_overtime USING ERRCODE='P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_overtime_vs_attendance ON public.overtime_requests;
CREATE TRIGGER trg_overtime_vs_attendance BEFORE INSERT OR UPDATE ON public.overtime_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_overtime_vs_attendance();

CREATE OR REPLACE FUNCTION public.report_overtime_violation(_employee_id uuid, _date date, _requested numeric)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a record; ename text; actor text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  SELECT * INTO a FROM public.actual_overtime_for(_employee_id, _date);
  IF a.has_movement AND NOT a.has_open_entry AND _requested <= a.max_overtime THEN RETURN; END IF;
  SELECT full_name INTO ename FROM employees WHERE id=_employee_id;
  SELECT full_name INTO actor FROM employees WHERE user_id=auth.uid() LIMIT 1;
  INSERT INTO notifications(title,message,type,target_audience,user_id,created_by,link)
  SELECT 'ზეგანაკვეთურის გადაჭარბების მცდელობა',
         coalesce(actor,'მენეჯერი')||' ცდილობდა '||coalesce(ename,'')||'-ზე '||_requested||' სთ ზეგანაკვეთურის ჩაწერას ('||_date||'), რეალური: '||a.max_overtime||' სთ',
         'critical','specific',ur.user_id,auth.uid(),'/overtime-requests'
  FROM (SELECT DISTINCT user_id FROM user_roles WHERE role IN ('admin','hr_manager')) ur;
END $$;
GRANT EXECUTE ON FUNCTION public.report_overtime_violation(uuid,date,numeric) TO authenticated;