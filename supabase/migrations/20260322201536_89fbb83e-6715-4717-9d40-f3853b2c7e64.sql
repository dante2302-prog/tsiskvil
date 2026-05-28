DROP FUNCTION IF EXISTS public.mark_password_changed(uuid);

CREATE OR REPLACE FUNCTION public.mark_password_changed()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.employees
  SET has_changed_password = true
  WHERE user_id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION public.mark_password_changed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_password_changed() TO authenticated;