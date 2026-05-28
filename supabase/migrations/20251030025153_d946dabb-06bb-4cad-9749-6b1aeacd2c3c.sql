-- Create storage buckets for candidate files
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('candidate-photos', 'candidate-photos', true),
  ('candidate-resumes', 'candidate-resumes', true)
ON CONFLICT (id) DO NOTHING;

-- Add photo_url column to candidates table
ALTER TABLE public.candidates 
ADD COLUMN IF NOT EXISTS photo_url TEXT,
ADD COLUMN IF NOT EXISTS resume_file_path TEXT;

-- Create RLS policies for candidate photos bucket
CREATE POLICY "Anyone can view candidate photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'candidate-photos');

CREATE POLICY "Anyone can upload candidate photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'candidate-photos');

CREATE POLICY "Admins and HR can delete candidate photos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'candidate-photos' AND
  (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
);

-- Create RLS policies for candidate resumes bucket
CREATE POLICY "Admins and HR can view candidate resumes"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'candidate-resumes' AND
  (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
);

CREATE POLICY "Anyone can upload candidate resumes"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'candidate-resumes');

CREATE POLICY "Admins and HR can delete candidate resumes"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'candidate-resumes' AND
  (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
);