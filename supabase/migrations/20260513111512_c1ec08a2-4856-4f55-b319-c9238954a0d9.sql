
CREATE TABLE public.pricing_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  contact_person text NOT NULL,
  contact_position text,
  email text NOT NULL,
  phone text,
  website text,
  industry text,
  country text,
  employee_count int,
  branches_count int,
  current_hr_system text,
  modules_needed text[] DEFAULT '{}',
  integrations_needed text[] DEFAULT '{}',
  special_requirements text,
  expected_users int,
  timeline text,
  budget_range text,
  hosting_preference text,
  additional_notes text,
  status text NOT NULL DEFAULT 'new',
  internal_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pricing_inquiries ENABLE ROW LEVEL SECURITY;

-- Anyone can submit
CREATE POLICY "Anyone can submit pricing inquiry"
  ON public.pricing_inquiries FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- Only admin/HR can view
CREATE POLICY "Admin/HR view pricing inquiries"
  ON public.pricing_inquiries FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admin/HR update pricing inquiries"
  ON public.pricing_inquiries FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admin/HR delete pricing inquiries"
  ON public.pricing_inquiries FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE TRIGGER update_pricing_inquiries_updated_at
  BEFORE UPDATE ON public.pricing_inquiries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
