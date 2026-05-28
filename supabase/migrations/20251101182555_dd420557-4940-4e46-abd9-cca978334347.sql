-- Soften FK constraints to allow deleting employees by nulling manager references
ALTER TABLE public.departments DROP CONSTRAINT IF EXISTS departments_manager_id_fkey;
ALTER TABLE public.departments
  ADD CONSTRAINT departments_manager_id_fkey
  FOREIGN KEY (manager_id) REFERENCES public.employees(id) ON DELETE SET NULL;

ALTER TABLE public.leave_requests DROP CONSTRAINT IF EXISTS leave_requests_manager_id_fkey;
ALTER TABLE public.leave_requests
  ADD CONSTRAINT leave_requests_manager_id_fkey
  FOREIGN KEY (manager_id) REFERENCES public.employees(id) ON DELETE SET NULL;

ALTER TABLE public.vehicle_requests DROP CONSTRAINT IF EXISTS vehicle_requests_manager_id_fkey;
ALTER TABLE public.vehicle_requests
  ADD CONSTRAINT vehicle_requests_manager_id_fkey
  FOREIGN KEY (manager_id) REFERENCES public.employees(id) ON DELETE SET NULL;

ALTER TABLE public.business_trip_requests DROP CONSTRAINT IF EXISTS business_trip_requests_manager_id_fkey;
ALTER TABLE public.business_trip_requests
  ADD CONSTRAINT business_trip_requests_manager_id_fkey
  FOREIGN KEY (manager_id) REFERENCES public.employees(id) ON DELETE SET NULL;