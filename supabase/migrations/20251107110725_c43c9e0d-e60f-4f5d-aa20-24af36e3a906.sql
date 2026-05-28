-- Add approval fields to budget_plans
ALTER TABLE public.budget_plans 
ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS rejection_reason text;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_budget_plans_status ON public.budget_plans(status);
CREATE INDEX IF NOT EXISTS idx_budget_plans_department ON public.budget_plans(department_id);

-- Update existing records to have submitted_by and set status to approved
UPDATE public.budget_plans 
SET status = 'approved', 
    submitted_by = created_by,
    approved_at = created_at
WHERE submitted_by IS NULL;

-- Drop existing policies
DROP POLICY IF EXISTS "Admins and HR can manage budget plans" ON public.budget_plans;
DROP POLICY IF EXISTS "Admins and HR can view all budgets" ON public.budget_plans;
DROP POLICY IF EXISTS "Admins and HR can insert budgets" ON public.budget_plans;
DROP POLICY IF EXISTS "Admins and HR can update budgets" ON public.budget_plans;
DROP POLICY IF EXISTS "Admins and HR can delete budgets" ON public.budget_plans;

-- Create new RLS policies
-- Department managers can create budget plans for their department
CREATE POLICY "Department managers can create budgets"
ON public.budget_plans
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role) OR
  (department_id IN (
    SELECT d.id FROM departments d 
    INNER JOIN employees e ON e.id = d.manager_id 
    WHERE e.user_id = auth.uid()
  ))
);

-- Users can view their own budgets and approved budgets
CREATE POLICY "Users can view budgets"
ON public.budget_plans
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role) OR
  submitted_by = auth.uid() OR
  status = 'approved'
);

-- Users can update their pending budgets
CREATE POLICY "Users can update pending budgets"
ON public.budget_plans
FOR UPDATE
TO authenticated
USING (
  (submitted_by = auth.uid() AND status = 'pending') OR
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Admins and HR can delete budgets
CREATE POLICY "Admins and HR can delete budgets"
ON public.budget_plans
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Create notification trigger for budget approval requests
CREATE OR REPLACE FUNCTION public.notify_budget_approval_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  dept_name TEXT;
BEGIN
  -- Get department name
  SELECT name INTO dept_name FROM departments WHERE id = NEW.department_id;

  -- Notify admins and HR managers about new budget request
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      created_by,
      user_id
    )
    SELECT 
      'ახალი ბიუჯეტის მოთხოვნა',
      'დეპარტამენტმა "' || COALESCE(dept_name, 'ყველა') || '" გააკეთა ბიუჯეტის მოთხოვნა კატეგორიისთვის: ' || NEW.category,
      'general',
      'specific',
      NEW.submitted_by,
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  -- Notify submitter about approval/rejection
  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id,
      created_by
    ) VALUES (
      CASE 
        WHEN NEW.status = 'approved' THEN 'ბიუჯეტი დამტკიცდა'
        ELSE 'ბიუჯეტი უარყოფილია'
      END,
      'თქვენი ბიუჯეტის მოთხოვნა (' || NEW.category || ') ' ||
      CASE 
        WHEN NEW.status = 'approved' THEN 'დამტკიცდა'
        ELSE 'უარყოფილია' || COALESCE('. მიზეზი: ' || NEW.rejection_reason, '')
      END,
      'general',
      'specific',
      NEW.submitted_by,
      NEW.approved_by
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS budget_approval_notification ON public.budget_plans;
CREATE TRIGGER budget_approval_notification
AFTER INSERT OR UPDATE ON public.budget_plans
FOR EACH ROW
EXECUTE FUNCTION public.notify_budget_approval_request();