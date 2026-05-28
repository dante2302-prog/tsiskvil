-- Create encrypted_sensitive_data table for storing encrypted PII
CREATE TABLE IF NOT EXISTS public.encrypted_employee_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL UNIQUE,
  -- Encrypted fields stored as base64 strings
  encrypted_personal_id TEXT, -- პირადი ნომერი (დაშიფრული)
  encrypted_phone TEXT, -- ტელეფონი (დაშიფრული)
  encrypted_email TEXT, -- ელ-ფოსტა (დაშიფრული)
  encrypted_address TEXT, -- მისამართი (დაშიფრული)
  encrypted_salary TEXT, -- ხელფასი (დაშიფრული)
  encrypted_bank_account TEXT, -- საბანკო ანგარიში (დაშიფრული)
  encrypted_bonus TEXT, -- ბონუსები (დაშიფრული)
  encrypted_pension_amount TEXT, -- საპენსიო შენატანი (დაშიფრული)
  -- Metadata
  encryption_version INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.encrypted_employee_data ENABLE ROW LEVEL SECURITY;

-- Only admins can access encrypted data directly
CREATE POLICY "Only admins can view encrypted data"
  ON public.encrypted_employee_data
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can insert encrypted data"
  ON public.encrypted_employee_data
  FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can update encrypted data"
  ON public.encrypted_employee_data
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only admins can delete encrypted data"
  ON public.encrypted_employee_data
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Create audit log for encryption access
CREATE TABLE IF NOT EXISTS public.encryption_access_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  employee_id UUID REFERENCES public.employees(id),
  access_type TEXT NOT NULL, -- 'decrypt', 'encrypt', 'view_masked'
  accessed_fields TEXT[], -- რომელი ველები იქნა ნანახი
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.encryption_access_log ENABLE ROW LEVEL SECURITY;

-- Only admins can view access logs
CREATE POLICY "Only admins can view encryption access logs"
  ON public.encryption_access_log
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- System can insert logs
CREATE POLICY "System can insert encryption access logs"
  ON public.encryption_access_log
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Add index for faster lookups
CREATE INDEX idx_encrypted_employee_data_employee_id ON public.encrypted_employee_data(employee_id);
CREATE INDEX idx_encryption_access_log_employee_id ON public.encryption_access_log(employee_id);
CREATE INDEX idx_encryption_access_log_user_id ON public.encryption_access_log(user_id);