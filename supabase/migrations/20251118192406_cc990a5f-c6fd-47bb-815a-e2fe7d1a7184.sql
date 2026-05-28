-- Drop existing policies first
DROP POLICY IF EXISTS "Allow authenticated users to view all user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Allow admins to insert user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Allow admins to delete user roles" ON public.user_roles;

-- Allow authenticated users to view user_roles for role management
CREATE POLICY "authenticated_view_user_roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (true);

-- Allow admins to insert new roles
CREATE POLICY "admins_insert_user_roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
);

-- Allow admins to delete roles
CREATE POLICY "admins_delete_user_roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
);
