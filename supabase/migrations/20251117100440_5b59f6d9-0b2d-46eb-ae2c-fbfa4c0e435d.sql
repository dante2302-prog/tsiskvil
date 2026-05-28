-- Add new employee information fields
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS actual_address TEXT,
ADD COLUMN IF NOT EXISTS legal_address TEXT,
ADD COLUMN IF NOT EXISTS education TEXT,
ADD COLUMN IF NOT EXISTS previous_experience TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_name TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_relation TEXT,
ADD COLUMN IF NOT EXISTS bank_account_number TEXT,
ADD COLUMN IF NOT EXISTS bank_name TEXT,
ADD COLUMN IF NOT EXISTS tax_benefits TEXT;

COMMENT ON COLUMN public.employees.actual_address IS 'ფაქტიური მისამართი - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.legal_address IS 'იურიდიული მისამართი - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.education IS 'განათლება - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.previous_experience IS 'წინა გამოცდილება - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.emergency_contact_name IS 'ემერჯენსი კონტაქტის სახელი - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.emergency_contact_phone IS 'ემერჯენსი კონტაქტის ტელეფონი - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.emergency_contact_relation IS 'ემერჯენსი კონტაქტის ნათესაობა - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.bank_account_number IS 'საბანკო ანგარიშის ნომერი - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.bank_name IS 'ბანკის დასახელება - თანამშრომლის მიერ შევსებული';
COMMENT ON COLUMN public.employees.tax_benefits IS 'საშემოსავლო შეღავათი (საქართველოს კანონის მიხედვით) - თანამშრომლის მიერ შევსებული';