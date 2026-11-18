CREATE TABLE public.employee_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  description text CHECK (description IS NULL OR char_length(description) <= 2000),
  remind_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  created_by uuid DEFAULT auth.uid(),
  completed_at timestamptz,
  completed_by uuid,
  notification_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX employee_reminders_employee_idx ON public.employee_reminders(employee_id, remind_at DESC);
CREATE INDEX employee_reminders_due_idx ON public.employee_reminders(remind_at)
  WHERE status = 'pending' AND notification_sent_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.employee_reminders TO authenticated;
GRANT ALL ON public.employee_reminders TO service_role;

ALTER TABLE public.employee_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin/HR manage employee reminders" ON public.employee_reminders
  FOR ALL TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin')) OR (SELECT public.has_role(auth.uid(), 'hr_manager')))
  WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin')) OR (SELECT public.has_role(auth.uid(), 'hr_manager')));

CREATE POLICY "Employees view own reminders" ON public.employee_reminders
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.employees e
    WHERE e.id = employee_reminders.employee_id AND e.user_id = auth.uid()
  ));

CREATE OR REPLACE FUNCTION public.prepare_employee_reminder()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND auth.uid() IS NOT NULL THEN
    NEW.created_by := auth.uid();
  END IF;

  IF NEW.status = 'completed' THEN
    IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'completed' THEN
      NEW.completed_at := COALESCE(NEW.completed_at, now());
      NEW.completed_by := COALESCE(NEW.completed_by, auth.uid());
    END IF;
  ELSE
    NEW.completed_at := NULL;
    NEW.completed_by := NULL;
  END IF;

  IF TG_OP = 'UPDATE' AND
     (NEW.remind_at IS DISTINCT FROM OLD.remind_at OR NEW.status IS DISTINCT FROM OLD.status) THEN
    NEW.notification_sent_at := NULL;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_prepare_employee_reminder
BEFORE INSERT OR UPDATE ON public.employee_reminders
FOR EACH ROW EXECUTE FUNCTION public.prepare_employee_reminder();