CREATE TABLE public.smart_academy_enrollments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  employee_id UUID,
  external_course_id INTEGER NOT NULL,
  course_title TEXT NOT NULL,
  course_link TEXT,
  course_price NUMERIC,
  course_duration TEXT,
  is_online BOOLEAN DEFAULT true,
  phone TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  hr_comment TEXT,
  processed_by UUID,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.smart_academy_enrollments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own enrollments"
ON public.smart_academy_enrollments FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own enrollments"
ON public.smart_academy_enrollments FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins and HR can view all enrollments"
ON public.smart_academy_enrollments FOR SELECT
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admins and HR can update enrollments"
ON public.smart_academy_enrollments FOR UPDATE
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admins and HR can delete enrollments"
ON public.smart_academy_enrollments FOR DELETE
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE TRIGGER update_smart_academy_enrollments_updated_at
BEFORE UPDATE ON public.smart_academy_enrollments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_sa_enrollments_user ON public.smart_academy_enrollments(user_id);
CREATE INDEX idx_sa_enrollments_status ON public.smart_academy_enrollments(status);