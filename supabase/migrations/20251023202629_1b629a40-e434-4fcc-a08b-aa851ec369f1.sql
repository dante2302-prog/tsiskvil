-- Create documents storage bucket and policies
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

-- Policies for documents bucket
create policy "Users can read own documents"
on storage.objects for select
using (
  bucket_id = 'documents' and (
    auth.uid()::text = (storage.foldername(name))[1]
    or has_role(auth.uid(), 'admin'::app_role)
    or has_role(auth.uid(), 'hr_manager'::app_role)
  )
);

create policy "Users can upload own documents"
on storage.objects for insert
with check (
  bucket_id = 'documents' and (
    auth.uid()::text = (storage.foldername(name))[1]
    or has_role(auth.uid(), 'admin'::app_role)
    or has_role(auth.uid(), 'hr_manager'::app_role)
  )
);

create policy "Users can delete own documents"
on storage.objects for delete
using (
  bucket_id = 'documents' and (
    auth.uid()::text = (storage.foldername(name))[1]
    or has_role(auth.uid(), 'admin'::app_role)
    or has_role(auth.uid(), 'hr_manager'::app_role)
  )
);
