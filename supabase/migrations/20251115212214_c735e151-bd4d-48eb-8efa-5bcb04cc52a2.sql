-- Ensure FK exists between overtime_requests.employee_id and employees.id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    WHERE t.relname = 'overtime_requests'
      AND c.conname = 'overtime_requests_employee_id_fkey'
  ) THEN
    ALTER TABLE public.overtime_requests
    ADD CONSTRAINT overtime_requests_employee_id_fkey
    FOREIGN KEY (employee_id)
    REFERENCES public.employees(id)
    ON DELETE CASCADE;
  END IF;
END $$;

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_overtime_requests_employee_id ON public.overtime_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_overtime_requests_created_at ON public.overtime_requests(created_at);
