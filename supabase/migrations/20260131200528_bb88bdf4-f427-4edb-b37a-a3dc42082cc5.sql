
-- Make documents bucket public so avatar URLs work
UPDATE storage.buckets SET public = true WHERE name = 'documents';

-- Add policy for employees to view their own avatars (public select)
DROP POLICY IF EXISTS "Public can view avatars" ON storage.objects;
CREATE POLICY "Public can view avatars"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'documents' 
  AND (storage.foldername(name))[1] = 'avatars'
);
