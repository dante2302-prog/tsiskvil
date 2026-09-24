DELETE FROM public.user_roles
WHERE role = 'admin'::public.app_role
  AND user_id = (SELECT id FROM auth.users WHERE lower(email) = 'dante2302@gmail.com');