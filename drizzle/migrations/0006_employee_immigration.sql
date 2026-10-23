CREATE TABLE public.employee_immigration (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL UNIQUE REFERENCES public.employees(id) ON DELETE CASCADE,
  work_permit_applied_at date,
  work_permit_received_at date,
  residence_applied boolean NOT NULL DEFAULT false,
  residence_applied_at date,
  residence_received boolean NOT NULL DEFAULT false,
  residence_received_at date,
  residence_expires_at date,
  notes text,
  last_alert_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_immigration TO authenticated;
GRANT ALL ON public.employee_immigration TO service_role;
ALTER TABLE public.employee_immigration ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HR manage immigration" ON public.employee_immigration FOR ALL TO authenticated
  USING ((select public.has_role(auth.uid(),'admin')) OR (select public.has_role(auth.uid(),'hr_manager')))
  WITH CHECK ((select public.has_role(auth.uid(),'admin')) OR (select public.has_role(auth.uid(),'hr_manager')));
CREATE POLICY "Employee reads own immigration" ON public.employee_immigration FOR SELECT TO authenticated
  USING (employee_id = (select public.get_current_employee_id()));

CREATE OR REPLACE FUNCTION public.check_immigration_deadlines()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r record; msg text; cnt int := 0; rec uuid;
BEGIN
  FOR r IN
    SELECT i.*, e.full_name FROM employee_immigration i
    JOIN employees e ON e.id = i.employee_id
    WHERE e.residency_status = 'non_resident' AND coalesce(e.status,'active') = 'active'
      AND (i.last_alert_at IS NULL OR i.last_alert_at < current_date)
  LOOP
    msg := NULL;
    IF i_overdue_apply(r.work_permit_received_at, r.residence_applied) THEN
      msg := r.full_name || ': სამუშაო ნებართვის მიღებიდან 10 დღე გავიდა, ბინადრობაზე განაცხადი არ არის შეტანილი';
    ELSIF r.residence_applied AND NOT r.residence_received AND r.residence_applied_at IS NOT NULL
          AND current_date > r.residence_applied_at + 30 THEN
      msg := r.full_name || ': ბინადრობაზე შეტანიდან 30 დღე გავიდა, ნებართვის მიღება არ არის აღნიშნული';
    ELSIF r.residence_expires_at IS NOT NULL AND (current_date = r.residence_expires_at - 30 OR current_date >= r.residence_expires_at) THEN
      msg := r.full_name || ': ბინადრობის ნებართვის ვადა იწურება ' || to_char(r.residence_expires_at,'DD.MM.YYYY');
    END IF;
    IF msg IS NOT NULL THEN
      FOR rec IN SELECT DISTINCT user_id FROM user_roles WHERE role IN ('admin','hr_manager') LOOP
        INSERT INTO notifications(title, message, type, target_audience, user_id, link)
        VALUES ('კრიტიკული: საემიგრაციო ვადა', msg, 'critical', 'specific', rec, '/immigration');
      END LOOP;
      UPDATE employee_immigration SET last_alert_at = current_date WHERE id = r.id;
      cnt := cnt + 1;
    END IF;
  END LOOP;
  RETURN cnt;
END $$;

CREATE OR REPLACE FUNCTION public.i_overdue_apply(received date, applied boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT received IS NOT NULL AND NOT applied AND current_date > received + 10
$$;
REVOKE EXECUTE ON FUNCTION public.check_immigration_deadlines() FROM anon, authenticated;