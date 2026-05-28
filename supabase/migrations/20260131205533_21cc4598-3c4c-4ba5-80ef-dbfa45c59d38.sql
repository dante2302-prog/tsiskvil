-- Create advertisements table for managing ads
CREATE TABLE public.advertisements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  image_url TEXT,
  link_url TEXT,
  ad_type VARCHAR(50) NOT NULL DEFAULT 'internal',
  placement VARCHAR(50) NOT NULL DEFAULT 'dashboard',
  priority INTEGER DEFAULT 0,
  start_date TIMESTAMP WITH TIME ZONE,
  end_date TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT true,
  click_count INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  target_roles TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.advertisements ENABLE ROW LEVEL SECURITY;

-- Policy for viewing ads (everyone can view active ads)
CREATE POLICY "Anyone can view active advertisements" 
ON public.advertisements 
FOR SELECT 
USING (is_active = true AND (start_date IS NULL OR start_date <= now()) AND (end_date IS NULL OR end_date >= now()));

-- Policy for admins to manage ads
CREATE POLICY "Admins can manage advertisements" 
ON public.advertisements 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr_manager')
  )
);

-- Create index for faster queries
CREATE INDEX idx_advertisements_active ON public.advertisements(is_active, start_date, end_date);
CREATE INDEX idx_advertisements_placement ON public.advertisements(placement);

-- Create trigger for updating updated_at
CREATE TRIGGER update_advertisements_updated_at
BEFORE UPDATE ON public.advertisements
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();