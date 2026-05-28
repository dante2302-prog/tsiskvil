-- Add unique constraint to email column in employees table
ALTER TABLE public.employees 
ADD CONSTRAINT employees_email_key UNIQUE (email);

-- Update the trigger function to handle new employee signups correctly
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