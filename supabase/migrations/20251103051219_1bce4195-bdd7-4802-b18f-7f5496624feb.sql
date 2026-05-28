-- Drop tables if they exist to start fresh
DROP TABLE IF EXISTS public.training_participants CASCADE;
DROP TABLE IF EXISTS public.training_courses CASCADE;
DROP FUNCTION IF EXISTS public.update_training_updated_at() CASCADE;

-- Create training_courses table
CREATE TABLE public.training_courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  course_status TEXT NOT NULL DEFAULT 'upcoming',
  instructor_name TEXT,
  instructor_email TEXT,
  start_date DATE NOT NULL,
  end_date DATE,
  duration_weeks INTEGER,
  max_participants INTEGER,
  location TEXT,
  is_online BOOLEAN DEFAULT false,
  meeting_link TEXT,
  budget NUMERIC(10,2),
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_course_status CHECK (course_status IN ('active', 'upcoming', 'completed', 'cancelled'))
);

-- Create training_participants table
CREATE TABLE public.training_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  training_id UUID NOT NULL REFERENCES public.training_courses(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL,
  enrollment_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  completion_date TIMESTAMP WITH TIME ZONE,
  participant_status TEXT NOT NULL DEFAULT 'enrolled',
  attendance_percentage NUMERIC(5,2) DEFAULT 0,
  final_score NUMERIC(5,2),
  certificate_issued BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_participant_status CHECK (participant_status IN ('enrolled', 'in_progress', 'completed', 'dropped', 'failed')),
  UNIQUE(training_id, employee_id)
);

-- Enable RLS
ALTER TABLE public.training_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_participants ENABLE ROW LEVEL SECURITY;

-- RLS Policies for training_courses
CREATE POLICY "Anyone can view training courses"
  ON public.training_courses
  FOR SELECT
  USING (true);

CREATE POLICY "Admins and HR can manage training courses"
  ON public.training_courses
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- RLS Policies for training_participants
CREATE POLICY "Employees can view their own training participation"
  ON public.training_participants
  FOR SELECT
  USING (
    employee_id = get_current_employee_id()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Admins and HR can manage training participants"
  ON public.training_participants
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Employees can enroll themselves"
  ON public.training_participants
  FOR INSERT
  WITH CHECK (employee_id = get_current_employee_id());

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_training_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Add triggers for updated_at
CREATE TRIGGER update_training_courses_updated_at
  BEFORE UPDATE ON public.training_courses
  FOR EACH ROW
  EXECUTE FUNCTION public.update_training_updated_at();

CREATE TRIGGER update_training_participants_updated_at
  BEFORE UPDATE ON public.training_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.update_training_updated_at();

-- Create indexes for better performance
CREATE INDEX idx_training_courses_status ON public.training_courses(course_status);
CREATE INDEX idx_training_courses_start_date ON public.training_courses(start_date);
CREATE INDEX idx_training_participants_employee ON public.training_participants(employee_id);
CREATE INDEX idx_training_participants_training ON public.training_participants(training_id);