
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS salary_type TEXT NOT NULL DEFAULT 'monthly' CHECK (salary_type IN ('monthly', 'hourly')),
ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC DEFAULT NULL;

COMMENT ON COLUMN public.employees.salary_type IS 'ანაზღაურების ტიპი: monthly (თვიური) ან hourly (საათობრივი)';
COMMENT ON COLUMN public.employees.hourly_rate IS 'საათობრივი განაკვეთი (მხოლოდ საათობრივი თანამშრომლებისთვის)';
