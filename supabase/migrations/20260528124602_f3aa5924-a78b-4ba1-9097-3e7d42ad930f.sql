
CREATE TABLE public.branch_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  from_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  to_branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  transfer_date date NOT NULL DEFAULT CURRENT_DATE,
  reason text,
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_branch_transfers_employee ON public.branch_transfers(employee_id);
CREATE INDEX idx_branch_transfers_to_branch ON public.branch_transfers(to_branch_id);

GRANT SELECT, INSERT ON public.branch_transfers TO authenticated;
GRANT ALL ON public.branch_transfers TO service_role;

ALTER TABLE public.branch_transfers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin/HR can view transfers"
  ON public.branch_transfers FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admin/HR can create transfers"
  ON public.branch_transfers FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Trigger: when a transfer record is created, update employee.branch_id
CREATE OR REPLACE FUNCTION public.apply_branch_transfer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.employees
  SET branch_id = NEW.to_branch_id,
      updated_at = now()
  WHERE id = NEW.employee_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_apply_branch_transfer
  AFTER INSERT ON public.branch_transfers
  FOR EACH ROW
  EXECUTE FUNCTION public.apply_branch_transfer();
