-- მენეჯერების ხედვიდან საბანკო ინფორმაციის ამოღება

DROP VIEW IF EXISTS public.employees_manager_view;

CREATE VIEW public.employees_manager_view
WITH (security_invoker = true)
AS
SELECT 
  id,
  user_id,
  full_name,
  last_name,
  email,
  position,
  department,
  status,
  hire_date,
  termination_date,
  avatar_url,
  date_of_birth,
  gender,
  phone_number,
  work_schedule_id,
  created_at,
  updated_at
  -- საბანკო ველები ამოღებულია:
  -- bank_name, bank_account, bank_account_number, bank_code
  -- ფინანსური: salary
  -- პერსონალური: personal_id_number, personal_id
FROM public.employees;

COMMENT ON VIEW public.employees_manager_view IS 'მენეჯერების ხედვა - საბანკო და ფინანსური ინფორმაციის გარეშე';

-- თანამშრომლების დირექტორია - მხოლოდ საჯარო ინფო
DROP VIEW IF EXISTS public.employees_directory;

CREATE VIEW public.employees_directory
WITH (security_invoker = true)
AS
SELECT 
  id,
  full_name,
  last_name,
  email,
  position,
  department,
  status,
  avatar_url,
  hire_date
FROM public.employees;

COMMENT ON VIEW public.employees_directory IS 'თანამშრომლების დირექტორია - მხოლოდ საჯარო ინფორმაცია';