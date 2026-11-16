-- Original-instance only: applies solely when this exact auth user and branch exist.
-- On a fresh Remix (empty auth.users) nothing is inserted, so the setup wizard runs.
INSERT INTO public.employees (user_id, email, full_name, department, "position", branch_id, hire_date, status)
SELECT u.id, u.email, 'სარა ჯანაშვილი', 'ადამიანური რესურსები', 'HR მენეჯერი', b.id, CURRENT_DATE, 'active'
FROM auth.users u
LEFT JOIN public.branches b ON b.id = 'deb895db-789c-45cb-bf1a-a74fb9ac06a8'
WHERE u.id = 'cef54ff4-1663-4c80-ab4c-8df9271e764b'
ON CONFLICT (email) DO UPDATE SET user_id = EXCLUDED.user_id;

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, r.role::public.app_role
FROM auth.users u CROSS JOIN (VALUES ('admin'), ('hr_manager')) AS r(role)
WHERE u.id = 'cef54ff4-1663-4c80-ab4c-8df9271e764b'
ON CONFLICT (user_id, role) DO NOTHING;
