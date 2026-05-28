
-- Insurance companies catalog table
CREATE TABLE public.insurance_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  company_type text NOT NULL DEFAULT 'health',
  logo_url text,
  website text,
  phone text,
  email text,
  address text,
  description text,
  rating numeric(2,1) CHECK (rating >= 0 AND rating <= 5),
  -- Coverage details
  health_coverage boolean DEFAULT false,
  dental_coverage boolean DEFAULT false,
  vision_coverage boolean DEFAULT false,
  life_insurance boolean DEFAULT false,
  accident_insurance boolean DEFAULT false,
  travel_insurance boolean DEFAULT false,
  -- Pricing
  min_monthly_premium numeric DEFAULT 0,
  max_monthly_premium numeric DEFAULT 0,
  group_discount_percent numeric DEFAULT 0,
  -- Contract terms
  min_contract_months integer DEFAULT 12,
  waiting_period_days integer DEFAULT 0,
  max_coverage_amount numeric DEFAULT 0,
  copay_percent numeric DEFAULT 0,
  -- Network
  partner_clinics_count integer DEFAULT 0,
  has_international_coverage boolean DEFAULT false,
  -- Status
  is_active boolean DEFAULT true,
  is_recommended boolean DEFAULT false,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid
);

-- Enable RLS
ALTER TABLE public.insurance_companies ENABLE ROW LEVEL SECURITY;

-- Policies: authenticated users can view, admin/hr can manage
CREATE POLICY "Authenticated users can view insurance companies"
  ON public.insurance_companies FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and HR can insert insurance companies"
  ON public.insurance_companies FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role) OR
    public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admin and HR can update insurance companies"
  ON public.insurance_companies FOR UPDATE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role) OR
    public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admin and HR can delete insurance companies"
  ON public.insurance_companies FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role) OR
    public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Updated_at trigger
CREATE TRIGGER update_insurance_companies_updated_at
  BEFORE UPDATE ON public.insurance_companies
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
