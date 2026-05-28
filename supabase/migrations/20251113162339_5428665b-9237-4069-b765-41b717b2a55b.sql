-- Add document upload field to leave_requests
ALTER TABLE public.leave_requests 
ADD COLUMN IF NOT EXISTS document_url TEXT,
ADD COLUMN IF NOT EXISTS document_file_name TEXT;