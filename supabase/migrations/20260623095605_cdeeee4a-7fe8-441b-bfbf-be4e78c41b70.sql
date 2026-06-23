
CREATE TABLE IF NOT EXISTS public.attendance_confirmations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  period_year int NOT NULL,
  period_month int NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  total_hours numeric NOT NULL DEFAULT 0,
  total_days int NOT NULL DEFAULT 0,
  note text,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  confirmed_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (employee_id, period_year, period_month)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_confirmations TO authenticated;
GRANT ALL ON public.attendance_confirmations TO service_role;

ALTER TABLE public.attendance_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Employees view own confirmations"
ON public.attendance_confirmations FOR SELECT
TO authenticated
USING (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "Employees insert own confirmations"
ON public.attendance_confirmations FOR INSERT
TO authenticated
WITH CHECK (
  employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "Admin/HR update confirmations"
ON public.attendance_confirmations FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admin/HR delete confirmations"
ON public.attendance_confirmations FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
