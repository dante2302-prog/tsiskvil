-- Fix search_path for functions
CREATE OR REPLACE FUNCTION public.generate_employee_number()
RETURNS TEXT 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN 'EMP-' || LPAD(nextval('employee_number_seq')::TEXT, 6, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.set_employee_number()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.employee_number IS NULL THEN
    NEW.employee_number := public.generate_employee_number();
  END IF;
  RETURN NEW;
END;
$$;