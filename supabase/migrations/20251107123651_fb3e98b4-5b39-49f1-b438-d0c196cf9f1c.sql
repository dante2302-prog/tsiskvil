-- Add personal ID number, bank account, and pension status to employees table
ALTER TABLE public.employees 
ADD COLUMN personal_id_number TEXT,
ADD COLUMN bank_account TEXT,
ADD COLUMN has_pension BOOLEAN DEFAULT false;

COMMENT ON COLUMN public.employees.personal_id_number IS 'პირადი ნომერი';
COMMENT ON COLUMN public.employees.bank_account IS 'საბანკო ანგარიში';
COMMENT ON COLUMN public.employees.has_pension IS 'საპენსიო აქვს';