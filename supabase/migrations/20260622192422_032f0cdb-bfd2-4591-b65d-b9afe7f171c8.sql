
ALTER TABLE public.employee_benefits
  ADD COLUMN IF NOT EXISTS granted_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS granted_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS service_category text NOT NULL DEFAULT 'benefit',
  ADD COLUMN IF NOT EXISTS reference_url text,
  ADD COLUMN IF NOT EXISTS attachment_url text;

ALTER TABLE public.employee_benefits
  DROP CONSTRAINT IF EXISTS employee_benefits_service_category_check;
ALTER TABLE public.employee_benefits
  ADD CONSTRAINT employee_benefits_service_category_check
  CHECK (service_category IN ('benefit','service','equipment','other'));

DROP POLICY IF EXISTS benefits_manager_view ON public.employee_benefits;
CREATE POLICY benefits_manager_view ON public.employee_benefits
  FOR SELECT
  USING (public.is_manager_of_employee(auth.uid(), employee_id));
