CREATE TABLE public.leave_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  year integer NOT NULL,
  carried_over_days numeric NOT NULL DEFAULT 0,
  annual_quota numeric NOT NULL DEFAULT 24,
  unpaid_quota numeric NOT NULL DEFAULT 15,
  unpaid_carried_over numeric NOT NULL DEFAULT 0,
  used_months jsonb NOT NULL DEFAULT '{}'::jsonb,
  unpaid_used_days numeric NOT NULL DEFAULT 0,
  total_used_days numeric NOT NULL DEFAULT 0,
  remaining_days numeric NOT NULL DEFAULT 0,
  unpaid_remaining_days numeric NOT NULL DEFAULT 0,
  imported_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, year)
);
CREATE INDEX leave_balances_year_idx ON public.leave_balances(year);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.leave_balances TO authenticated;
GRANT ALL ON public.leave_balances TO service_role;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin/HR manage leave balances" ON public.leave_balances FOR ALL TO authenticated
  USING ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')))
  WITH CHECK ((SELECT public.has_role(auth.uid(),'admin')) OR (SELECT public.has_role(auth.uid(),'hr_manager')));
CREATE POLICY "Employees view own leave balance" ON public.leave_balances FOR SELECT TO authenticated
  USING (employee_id IN (SELECT e.id FROM public.employees e WHERE e.user_id = auth.uid()));

CREATE OR REPLACE FUNCTION public.compute_leave_balance()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE s numeric := 0; m int;
BEGIN
  FOR m IN 1..12 LOOP
    s := s + COALESCE(NULLIF(NEW.used_months->>m::text,'')::numeric, 0);
  END LOOP;
  NEW.total_used_days := round(s, 2);
  NEW.remaining_days := round(NEW.carried_over_days + NEW.annual_quota - s, 2);
  NEW.unpaid_remaining_days := round(NEW.unpaid_carried_over + NEW.unpaid_quota - NEW.unpaid_used_days, 2);
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER trg_compute_leave_balance BEFORE INSERT OR UPDATE ON public.leave_balances
  FOR EACH ROW EXECUTE FUNCTION public.compute_leave_balance();