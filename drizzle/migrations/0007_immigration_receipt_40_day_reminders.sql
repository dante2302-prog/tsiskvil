CREATE OR REPLACE FUNCTION public.immigration_deadline_alerts(work_received date, applied boolean, received boolean, residence_expiry date, as_of date)
RETURNS TABLE(event_key text, severity text, due_date date, message_ka text, message_en text)
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT 'residence_receipt', CASE WHEN as_of >= work_received + 40 THEN 'critical' ELSE 'warning' END,
    work_received + 40,
    CASE WHEN as_of >= work_received + 40 THEN 'სამუშაო ნებართვის მიღებიდან 40 დღე გავიდა — ბინადრობის ნებართვა უკვე მიღებული უნდა იყოს; მიღება არ არის აღნიშნული.' ELSE 'ბინადრობის ნებართვის მიღების ვადა ახლოვდება — ბოლო ვადა: ' || to_char(work_received + 40, 'DD.MM.YYYY') || '.' END,
    CASE WHEN as_of >= work_received + 40 THEN '40 days have elapsed since work permit receipt — the residence permit should already be received; receipt is not marked.' ELSE 'Residence permit receipt is due soon — deadline: ' || to_char(work_received + 40, 'DD.MM.YYYY') || '.' END
  WHERE work_received IS NOT NULL AND NOT received AND as_of >= work_received + 37
  UNION ALL
  SELECT 'residence_application', 'critical', work_received + 10,
    'სამუშაო ნებართვის მიღებიდან 10 დღე გავიდა, ბინადრობაზე განაცხადი არ არის შეტანილი.',
    'More than 10 days have elapsed since work permit receipt; the residence application is not marked as submitted.'
  WHERE work_received IS NOT NULL AND NOT applied AND NOT received AND as_of > work_received + 10
  UNION ALL
  SELECT 'residence_expiry', CASE WHEN as_of >= residence_expiry THEN 'critical' ELSE 'warning' END, residence_expiry,
    'ბინადრობის ნებართვის ვადა იწურება ' || to_char(residence_expiry, 'DD.MM.YYYY') || '.',
    'Residence permit expires on ' || to_char(residence_expiry, 'DD.MM.YYYY') || '.'
  WHERE residence_expiry IS NOT NULL AND (as_of = residence_expiry - 30 OR as_of >= residence_expiry)
$$;
REVOKE ALL ON FUNCTION public.immigration_deadline_alerts(date, boolean, boolean, date, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.immigration_deadline_alerts(date, boolean, boolean, date, date) TO service_role;

CREATE OR REPLACE FUNCTION public.check_immigration_deadlines()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r record; a record; recipient uuid; notification_title text; notification_message text;
  count_inserted integer := 0; inserted integer;
  today date := (now() AT TIME ZONE 'Asia/Tbilisi')::date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('immigration-deadlines-daily'));
  FOR r IN
    SELECT i.*, e.full_name, e.user_id FROM public.employee_immigration i
    JOIN public.employees e ON e.id = i.employee_id
    WHERE e.residency_status = 'non_resident' AND coalesce(e.status, 'active') = 'active'
  LOOP
    FOR a IN SELECT * FROM public.immigration_deadline_alerts(r.work_permit_received_at, r.residence_applied, r.residence_received, r.residence_expires_at, today)
    LOOP
      notification_title := CASE WHEN a.severity = 'critical' THEN 'კრიტიკული: საემიგრაციო ვადა / Critical: immigration deadline' ELSE 'შეხსენება: საემიგრაციო ვადა / Reminder: immigration deadline' END;
      notification_message := r.full_name || ': ' || a.message_ka || E'\n' || r.full_name || ': ' || a.message_en;
      FOR recipient IN
        SELECT DISTINCT ur.user_id FROM public.user_roles ur WHERE ur.role IN ('admin', 'hr_manager')
        UNION
        SELECT r.user_id WHERE r.user_id IS NOT NULL AND a.event_key = 'residence_receipt'
      LOOP
        INSERT INTO public.notifications(title, message, type, target_audience, user_id, link)
        SELECT notification_title, notification_message, a.severity, 'specific', recipient,
          CASE WHEN recipient = r.user_id THEN '/portal' ELSE '/immigration' END
        WHERE NOT EXISTS (
          SELECT 1 FROM public.notifications n
          WHERE n.user_id = recipient AND n.title = notification_title AND n.message = notification_message
            AND (n.created_at AT TIME ZONE 'Asia/Tbilisi')::date = today
        );
        GET DIAGNOSTICS inserted = ROW_COUNT;
        count_inserted := count_inserted + inserted;
      END LOOP;
    END LOOP;
  END LOOP;
  RETURN count_inserted;
END $$;
REVOKE ALL ON FUNCTION public.check_immigration_deadlines() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_immigration_deadlines() TO service_role;