-- Relax FK on vehicle_requests.employee_id to allow deleting employees
ALTER TABLE public.vehicle_requests
  DROP CONSTRAINT IF EXISTS vehicle_requests_employee_id_fkey;

ALTER TABLE public.vehicle_requests
  ADD CONSTRAINT vehicle_requests_employee_id_fkey
  FOREIGN KEY (employee_id)
  REFERENCES public.employees(id)
  ON DELETE SET NULL;

-- Make employee_id nullable so ON DELETE SET NULL works
ALTER TABLE public.vehicle_requests
  ALTER COLUMN employee_id DROP NOT NULL;