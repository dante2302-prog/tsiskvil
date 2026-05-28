-- Create table for office locations (geofencing)
CREATE TABLE public.office_locations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  radius_meters INTEGER NOT NULL DEFAULT 200,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.office_locations ENABLE ROW LEVEL SECURITY;

-- Allow everyone to read office locations
CREATE POLICY "Anyone can view office locations" 
ON public.office_locations 
FOR SELECT 
USING (true);

-- Only admins can manage office locations
CREATE POLICY "Admins can manage office locations" 
ON public.office_locations 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role = 'admin'
  )
);

-- Add suspicious_location flag to attendance
ALTER TABLE public.attendance 
ADD COLUMN IF NOT EXISTS is_suspicious_location BOOLEAN DEFAULT false;

-- Create table for location alerts
CREATE TABLE public.location_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  attendance_id UUID REFERENCES public.attendance(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE CASCADE,
  expected_location TEXT,
  actual_location TEXT,
  distance_meters INTEGER,
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  review_notes TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'flagged')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.location_alerts ENABLE ROW LEVEL SECURITY;

-- HR/Admin can view location alerts
CREATE POLICY "HR can view location alerts" 
ON public.location_alerts 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr_manager')
  )
);

CREATE POLICY "HR can manage location alerts" 
ON public.location_alerts 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr_manager')
  )
);

-- Insert service role policy for edge functions
CREATE POLICY "Service role can insert location alerts" 
ON public.location_alerts 
FOR INSERT 
WITH CHECK (true);

-- Enable realtime for location alerts
ALTER PUBLICATION supabase_realtime ADD TABLE public.location_alerts;