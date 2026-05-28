-- Make the documents bucket public so avatar images can be displayed
UPDATE storage.buckets 
SET public = true 
WHERE id = 'documents';

-- Add RLS policies for public read access to avatars folder
CREATE POLICY "Avatar images are publicly accessible" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = 'avatars');

-- Allow authenticated users to upload their avatars
CREATE POLICY "Authenticated users can upload avatars" 
ON storage.objects 
FOR INSERT 
WITH CHECK (
  bucket_id = 'documents' 
  AND (storage.foldername(name))[1] = 'avatars'
  AND auth.role() = 'authenticated'
);

-- Allow authenticated users to update avatars
CREATE POLICY "Authenticated users can update avatars" 
ON storage.objects 
FOR UPDATE 
USING (
  bucket_id = 'documents' 
  AND (storage.foldername(name))[1] = 'avatars'
  AND auth.role() = 'authenticated'
);

-- Allow authenticated users to delete avatars
CREATE POLICY "Authenticated users can delete avatars" 
ON storage.objects 
FOR DELETE 
USING (
  bucket_id = 'documents' 
  AND (storage.foldername(name))[1] = 'avatars'
  AND auth.role() = 'authenticated'
);