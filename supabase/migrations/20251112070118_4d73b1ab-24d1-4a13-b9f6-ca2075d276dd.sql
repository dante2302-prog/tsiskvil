-- Add phone field to employees table if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'employees' 
    AND column_name = 'phone'
  ) THEN
    ALTER TABLE public.employees ADD COLUMN phone TEXT;
  END IF;
END $$;