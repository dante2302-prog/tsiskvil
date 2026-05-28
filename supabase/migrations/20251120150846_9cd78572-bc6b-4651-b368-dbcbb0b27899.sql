-- Add employee_number column if not exists
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS employee_number TEXT;

-- Add personal_id column if not exists
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS personal_id TEXT;

-- Create unique constraints for personal_id and phone (only if not empty)
CREATE UNIQUE INDEX IF NOT EXISTS employees_personal_id_unique 
ON public.employees (personal_id) 
WHERE personal_id IS NOT NULL AND personal_id != '';

CREATE UNIQUE INDEX IF NOT EXISTS employees_phone_unique 
ON public.employees (phone) 
WHERE phone IS NOT NULL AND phone != '';

-- Create unique constraint for employee_number
CREATE UNIQUE INDEX IF NOT EXISTS employees_employee_number_unique 
ON public.employees (employee_number) 
WHERE employee_number IS NOT NULL;

-- Create sequence for employee numbers
CREATE SEQUENCE IF NOT EXISTS employee_number_seq START WITH 1001;

-- Create function to generate employee number
CREATE OR REPLACE FUNCTION public.generate_employee_number()
RETURNS TEXT AS $$
BEGIN
  RETURN 'EMP-' || LPAD(nextval('employee_number_seq')::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-generate employee number on insert
CREATE OR REPLACE FUNCTION public.set_employee_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.employee_number IS NULL THEN
    NEW.employee_number := public.generate_employee_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_employee_number_trigger ON public.employees;
CREATE TRIGGER set_employee_number_trigger
BEFORE INSERT ON public.employees
FOR EACH ROW
EXECUTE FUNCTION public.set_employee_number();