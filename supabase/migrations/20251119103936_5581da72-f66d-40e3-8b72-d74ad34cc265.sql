-- Allow deleting employees by relaxing FK on business_trip_requests.employee_id
ALTER TABLE public.business_trip_requests
  DROP CONSTRAINT IF EXISTS business_trip_requests_employee_id_fkey;

ALTER TABLE public.business_trip_requests
  ADD CONSTRAINT business_trip_requests_employee_id_fkey
  FOREIGN KEY (employee_id)
  REFERENCES public.employees(id)
  ON DELETE SET NULL;