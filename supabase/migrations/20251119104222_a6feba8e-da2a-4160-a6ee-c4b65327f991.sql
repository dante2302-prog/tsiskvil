-- Make employee_id nullable to allow ON DELETE SET NULL
ALTER TABLE public.business_trip_requests
  ALTER COLUMN employee_id DROP NOT NULL;