
ALTER TABLE public.attendance_devices 
ADD COLUMN IF NOT EXISTS api_key TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS webhook_url TEXT,
ADD COLUMN IF NOT EXISTS device_model TEXT,
ADD COLUMN IF NOT EXISTS notes TEXT;

-- Generate API key for existing devices
UPDATE public.attendance_devices 
SET api_key = 'dk_' || encode(gen_random_bytes(24), 'hex')
WHERE api_key IS NULL;
