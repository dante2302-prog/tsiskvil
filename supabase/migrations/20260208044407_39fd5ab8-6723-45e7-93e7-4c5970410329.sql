
DROP VIEW IF EXISTS public.employees_manager_view;

CREATE VIEW public.employees_manager_view
WITH (security_invoker = on) AS
SELECT id,
    user_id,
    full_name,
    last_name,
    email,
    "position",
    department,
    status,
    hire_date,
    termination_date,
    avatar_url,
    date_of_birth,
    gender,
    phone_number,
    work_schedule_id,
    salary,
    created_at,
    updated_at
FROM employees;
