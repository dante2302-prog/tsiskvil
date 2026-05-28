
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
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
      -- Use transactionally-safe bootstrap function
      PERFORM public.bootstrap_admin_role(NEW.id);
    ELSE
      INSERT INTO public.user_roles (user_id, role)
      VALUES (NEW.id, 'hr_manager')
      ON CONFLICT (user_id, role) DO NOTHING;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;
