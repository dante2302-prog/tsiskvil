-- Add approval columns to budget_expenses
ALTER TABLE public.budget_expenses
ADD COLUMN status TEXT NOT NULL DEFAULT 'approved',
ADD COLUMN approval_required BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN approval_threshold NUMERIC DEFAULT 1000,
ADD COLUMN approved_by UUID REFERENCES auth.users(id),
ADD COLUMN approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN rejection_reason TEXT;

-- Create function to determine if approval is required
CREATE OR REPLACE FUNCTION public.check_expense_approval_requirement()
RETURNS TRIGGER AS $$
BEGIN
  -- Set approval_required based on amount threshold (default 1000)
  IF NEW.amount >= COALESCE(NEW.approval_threshold, 1000) THEN
    NEW.approval_required := true;
    -- Set status to pending if approval is required and not yet approved
    IF NEW.status = 'approved' AND NEW.approved_by IS NULL THEN
      NEW.status := 'pending';
    END IF;
  ELSE
    NEW.approval_required := false;
    -- Auto-approve if below threshold
    IF NEW.status = 'pending' THEN
      NEW.status := 'approved';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public';

-- Create trigger for checking approval requirement
CREATE TRIGGER expense_approval_check_trigger
  BEFORE INSERT OR UPDATE ON public.budget_expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.check_expense_approval_requirement();

-- Create function to notify about expense approval requests
CREATE OR REPLACE FUNCTION public.notify_expense_approval_request()
RETURNS TRIGGER AS $$
DECLARE
  dept_name TEXT;
  creator_email TEXT;
BEGIN
  -- Get department name
  SELECT name INTO dept_name FROM departments WHERE id = NEW.department_id;
  
  -- Get creator email
  SELECT email INTO creator_email FROM auth.users WHERE id = NEW.created_by;

  -- Notify admins and HR managers about new expense requiring approval
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' AND NEW.approval_required = true THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      created_by,
      user_id
    )
    SELECT 
      'ხარჯის დადასტურების მოთხოვნა',
      'ახალი ხარჯი მოითხოვს დადასტურებას: ' || NEW.category || 
      CASE WHEN dept_name IS NOT NULL THEN ' (' || dept_name || ')' ELSE '' END ||
      ' - ₾' || NEW.amount::TEXT,
      'general',
      'specific',
      NEW.created_by,
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  -- Notify creator about approval/rejection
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
        WHEN NEW.status = 'approved' THEN 'ხარჯი დამტკიცდა'
        ELSE 'ხარჯი უარყოფილია'
      END,
      'თქვენი ხარჯის ჩანაწერი (' || NEW.category || ', ₾' || NEW.amount::TEXT || ') ' ||
      CASE 
        WHEN NEW.status = 'approved' THEN 'დამტკიცდა'
        ELSE 'უარყოფილია' || COALESCE('. მიზეზი: ' || NEW.rejection_reason, '')
      END,
      'general',
      'specific',
      NEW.created_by,
      NEW.approved_by
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public';

-- Create trigger for expense approval notifications
CREATE TRIGGER expense_approval_notification_trigger
  AFTER INSERT OR UPDATE ON public.budget_expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_expense_approval_request();

-- Update RLS policies to handle pending expenses
DROP POLICY IF EXISTS "Users can view expenses" ON public.budget_expenses;

CREATE POLICY "Users can view expenses"
  ON public.budget_expenses
  FOR SELECT
  USING (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR created_by = auth.uid()
    OR department_id IN (
      SELECT d.id FROM departments d 
      JOIN employees e ON e.id = d.manager_id 
      WHERE e.user_id = auth.uid()
    )
  );

-- Allow admins and HR to update for approval
CREATE POLICY "Admins and HR can approve expenses"
  ON public.budget_expenses
  FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  );