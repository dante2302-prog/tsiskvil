-- Fix Critical Security Issues

-- 1. Fix profiles table - require authentication for viewing profiles
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- 2. Make storage buckets private
UPDATE storage.buckets 
SET public = false 
WHERE id IN ('candidate-photos', 'candidate-resumes');

-- 3. Update candidate-photos storage policies to require authentication
DROP POLICY IF EXISTS "Anyone can upload candidate photos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view candidate photos" ON storage.objects;

CREATE POLICY "Authenticated users can upload candidate photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'candidate-photos' 
    AND auth.uid() IS NOT NULL
  );

CREATE POLICY "Authenticated users can view candidate photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'candidate-photos'
  );

-- 4. Update candidate-resumes storage policies
DROP POLICY IF EXISTS "Anyone can upload candidate resumes" ON storage.objects;

CREATE POLICY "Authenticated users can upload candidate resumes"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'candidate-resumes'
    AND auth.uid() IS NOT NULL
  );

-- Note: Admin/HR SELECT policy for candidate-resumes already exists and is appropriate