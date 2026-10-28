-- Who may change an employee's photo: the employee, admin, central HR, or their department manager.
CREATE OR REPLACE FUNCTION public.can_manage_employee_photo(_employee_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
    OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = _employee_id AND e.user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.employees emp
      JOIN public.departments d ON d.name = emp.department
      JOIN public.employees mgr ON mgr.id = d.manager_id
      WHERE emp.id = _employee_id AND mgr.user_id = auth.uid())
  )
$$;

-- Extract the employee id from "avatars/<employee-uuid>-<timestamp>.<ext>".
CREATE OR REPLACE FUNCTION public.avatar_path_employee_id(_name text)
RETURNS uuid LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE v text := substring(_name from '^avatars/([0-9a-fA-F-]{36})-');
BEGIN
  RETURN v::uuid;
EXCEPTION WHEN others THEN RETURN NULL;
END $$;

-- Managers may update only the photo field, via this checked function.
CREATE OR REPLACE FUNCTION public.set_employee_avatar(_employee_id uuid, _avatar_url text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_manage_employee_photo(_employee_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF _avatar_url IS NOT NULL AND length(_avatar_url) > 2048 THEN
    RAISE EXCEPTION 'Invalid avatar url';
  END IF;
  UPDATE public.employees SET avatar_url = _avatar_url WHERE id = _employee_id;
END $$;
REVOKE ALL ON FUNCTION public.set_employee_avatar(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_employee_avatar(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_employee_photo(uuid) TO authenticated;

-- Storage: replace the "any signed-in user" avatar write rules.
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete avatars" ON storage.objects;

CREATE POLICY "Authorized users can upload avatars" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'avatars' AND (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
  OR public.can_manage_employee_photo(public.avatar_path_employee_id(name))));

CREATE POLICY "Authorized users can update avatars" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'avatars' AND (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
  OR public.can_manage_employee_photo(public.avatar_path_employee_id(name))));

CREATE POLICY "Authorized users can delete avatars" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'avatars' AND (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
  OR public.can_manage_employee_photo(public.avatar_path_employee_id(name))));