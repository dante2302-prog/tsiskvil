ALTER TABLE public.contracts 
ADD COLUMN IF NOT EXISTS renewal_status text DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS renewed_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS renewed_by uuid,
ADD COLUMN IF NOT EXISTS renewal_notes text;