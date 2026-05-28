-- Ensure helper function to check if any admin exists
CREATE OR REPLACE FUNCTION public.has_any_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin');
$$;

-- Update new user handler to assign roles from metadata safely
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  req_role text := NEW.raw_user_meta_data->>'role';
BEGIN
  -- Create profile
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'მომხმარებელი')
  )
  ON CONFLICT (id) DO NOTHING;
  
  -- Always grant base employee role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'employee')
  ON CONFLICT (user_id, role) DO NOTHING;
  
  -- Optionally grant requested elevated role
  IF req_role IN ('hr_manager', 'admin') THEN
    IF req_role = 'admin' THEN
      -- Only allow admin if none exists yet (bootstrap first admin)
      IF NOT public.has_any_admin() THEN
        INSERT INTO public.user_roles (user_id, role)
        VALUES (NEW.id, 'admin')
        ON CONFLICT (user_id, role) DO NOTHING;
      END IF;
    ELSE
      -- Allow HR manager assignment on signup
      INSERT INTO public.user_roles (user_id, role)
      VALUES (NEW.id, 'hr_manager')
      ON CONFLICT (user_id, role) DO NOTHING;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Create trigger on auth.users to run the handler
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RLS policies to allow safe self-assignment where appropriate
-- Allow users to self-assign HR role
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_roles' AND policyname = 'Users can self-assign HR'
  ) THEN
    CREATE POLICY "Users can self-assign HR"
    ON public.user_roles
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid() AND role = 'hr_manager');
  END IF;
END $$;

-- Allow first admin to self-assign admin if none exists
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_roles' AND policyname = 'First user can self-assign admin'
  ) THEN
    CREATE POLICY "First user can self-assign admin"
    ON public.user_roles
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid() AND role = 'admin' AND NOT public.has_any_admin());
  END IF;
END $$;