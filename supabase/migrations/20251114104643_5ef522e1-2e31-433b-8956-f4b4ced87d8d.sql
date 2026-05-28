-- Create storage bucket for employee contracts
INSERT INTO storage.buckets (id, name, public)
VALUES ('employee-contracts', 'employee-contracts', false)
ON CONFLICT (id) DO NOTHING;

-- Add file_url column to contracts table if it doesn't exist
ALTER TABLE public.contracts 
ADD COLUMN IF NOT EXISTS file_url TEXT;

-- Create storage policies for employee contracts
CREATE POLICY "Authenticated users can view contract files"
ON storage.objects FOR SELECT
USING (bucket_id = 'employee-contracts' AND auth.role() = 'authenticated');

CREATE POLICY "Admin and HR can upload contract files"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'employee-contracts' AND 
  auth.role() = 'authenticated'
);

CREATE POLICY "Admin and HR can delete contract files"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'employee-contracts' AND 
  auth.role() = 'authenticated'
);