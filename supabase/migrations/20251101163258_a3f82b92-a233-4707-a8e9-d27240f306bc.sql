-- Fix RLS policies to allow all authenticated users to view organizational data

-- Drop existing restrictive policies if any
DROP POLICY IF EXISTS "Users can view departments" ON departments;
DROP POLICY IF EXISTS "HR managers and admins can manage departments" ON departments;

-- Allow all authenticated users to view departments
CREATE POLICY "All authenticated users can view departments"
ON departments
FOR SELECT
TO authenticated
USING (true);

-- Only admins and HR managers can modify departments
CREATE POLICY "Admins and HR managers can manage departments"
ON departments
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'hr_manager')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'hr_manager')
);

-- Ensure all authenticated users can view their own role
DROP POLICY IF EXISTS "Users can view their own roles" ON user_roles;
CREATE POLICY "Users can view their own roles"
ON user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Allow viewing all user roles for admins
DROP POLICY IF EXISTS "Admins can view all roles" ON user_roles;
CREATE POLICY "Admins can view all roles"
ON user_roles
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Ensure the trigger is properly set to grant employee role on signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();