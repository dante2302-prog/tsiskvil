
-- user_roles: ON DELETE CASCADE
ALTER TABLE public.user_roles
  DROP CONSTRAINT IF EXISTS user_roles_user_id_fkey;
ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- chat_participants: ON DELETE CASCADE
ALTER TABLE public.chat_participants
  DROP CONSTRAINT IF EXISTS chat_participants_user_id_fkey;
ALTER TABLE public.chat_participants
  ADD CONSTRAINT chat_participants_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- employees: ON DELETE CASCADE for user_id, SET NULL for created_by
ALTER TABLE public.employees
  DROP CONSTRAINT IF EXISTS employees_user_id_fkey;
ALTER TABLE public.employees
  ADD CONSTRAINT employees_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.employees
  DROP CONSTRAINT IF EXISTS employees_created_by_fkey;
ALTER TABLE public.employees
  ADD CONSTRAINT employees_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
