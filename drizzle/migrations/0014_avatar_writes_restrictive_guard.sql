-- Guard so broader "documents" upload rules cannot be used to write into avatars/.
CREATE POLICY "Avatar writes require photo permission" ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'avatars') OR
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
  OR public.can_manage_employee_photo(public.avatar_path_employee_id(name)));