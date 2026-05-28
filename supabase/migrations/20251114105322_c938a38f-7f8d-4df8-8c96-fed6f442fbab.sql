-- Add signature fields to contracts table
ALTER TABLE public.contracts 
ADD COLUMN IF NOT EXISTS signed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS signature_data TEXT;