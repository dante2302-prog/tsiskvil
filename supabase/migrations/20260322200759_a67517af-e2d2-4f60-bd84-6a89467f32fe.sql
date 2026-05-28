CREATE OR REPLACE FUNCTION public.mark_password_changed(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  UPDATE public.employees
  SET has_changed_password = true
  WHERE user_id = p_user_id;
END;
$$;