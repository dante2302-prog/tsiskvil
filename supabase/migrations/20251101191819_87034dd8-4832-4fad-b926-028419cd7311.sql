-- Add user_id column to employees table for better RLS integration
ALTER TABLE public.employees 
ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Update existing employees to link with their auth users by email
UPDATE public.employees e
SET user_id = u.id
FROM auth.users u
WHERE e.email = u.email;

-- Update trigger to set user_id automatically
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
    user_id,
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
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    'თანამშრომელი',
    'active',
    CURRENT_DATE,
    NOW(),
    NOW()
  )
  ON CONFLICT (email) DO UPDATE
  SET user_id = EXCLUDED.user_id;
  
  RETURN NEW;
END;
$$;

-- Update attendance RLS policies to use user_id for better performance
DROP POLICY IF EXISTS "Employees can create their own attendance" ON public.attendance;
DROP POLICY IF EXISTS "Employees can update their own attendance" ON public.attendance;
DROP POLICY IF EXISTS "Employees can view their own attendance" ON public.attendance;

CREATE POLICY "Employees can create their own attendance" 
ON public.attendance
FOR INSERT
WITH CHECK (
  employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Employees can update their own attendance" 
ON public.attendance
FOR UPDATE
USING (
  employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Employees can view their own attendance" 
ON public.attendance
FOR SELECT
USING (
  employee_id IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role) 
  OR is_manager_of_employee(auth.uid(), employee_id)
);