INSERT INTO public.employees (user_id, email, full_name, department, "position", branch_id, hire_date, status)
VALUES ('cef54ff4-1663-4c80-ab4c-8df9271e764b', 'janashvilisara@gmail.com', 'სარა ჯანაშვილი', 'ადამიანური რესურსები', 'HR მენეჯერი', 'deb895db-789c-45cb-bf1a-a74fb9ac06a8', CURRENT_DATE, 'active')
ON CONFLICT (email) DO UPDATE SET user_id = EXCLUDED.user_id;

INSERT INTO public.user_roles (user_id, role) VALUES
 ('cef54ff4-1663-4c80-ab4c-8df9271e764b', 'admin'),
 ('cef54ff4-1663-4c80-ab4c-8df9271e764b', 'hr_manager')
ON CONFLICT (user_id, role) DO NOTHING;