-- Create function to automatically add new users to employees table
CREATE OR REPLACE FUNCTION public.handle_new_employee_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert new employee record when user signs up
  INSERT INTO public.employees (
    id,
    full_name,
    email,
    position,
    status,
    hire_date,
    created_at,
    updated_at
  )
  VALUES (
    gen_random_uuid(),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    'თანამშრომელი',
    'active',
    CURRENT_DATE,
    NOW(),
    NOW()
  )
  ON CONFLICT (email) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- Create trigger to run after user signup
DROP TRIGGER IF EXISTS on_auth_user_created_employee ON auth.users;
CREATE TRIGGER on_auth_user_created_employee
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_employee_signup();