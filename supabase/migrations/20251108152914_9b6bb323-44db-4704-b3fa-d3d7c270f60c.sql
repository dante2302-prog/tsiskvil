-- Create organization_info table
CREATE TABLE IF NOT EXISTS public.organization_info (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_name TEXT NOT NULL,
  identification_code TEXT,
  structural_unit TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.organization_info ENABLE ROW LEVEL SECURITY;

-- Admins and HR can manage organization info
CREATE POLICY "Admins and HR can manage organization info"
ON public.organization_info
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Anyone can view organization info
CREATE POLICY "Anyone can view organization info"
ON public.organization_info
FOR SELECT
TO authenticated
USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_organization_info_updated_at
  BEFORE UPDATE ON public.organization_info
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();