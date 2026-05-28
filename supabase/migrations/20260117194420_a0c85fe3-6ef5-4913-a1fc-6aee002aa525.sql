-- 1. Fix chat_participants: Users should only add themselves
DROP POLICY IF EXISTS "Users can join rooms" ON public.chat_participants;
CREATE POLICY "Users can add themselves to rooms"
ON public.chat_participants
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- 2. Fix dsr_requests: Users should create requests for themselves
DROP POLICY IF EXISTS "Users can create DSR requests" ON public.dsr_requests;
CREATE POLICY "Users create DSR requests for themselves"
ON public.dsr_requests
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL AND (user_id IS NULL OR user_id = auth.uid()));

-- 3. Fix employee_feedback: Employees create their own feedback
DROP POLICY IF EXISTS "Employees can create feedback" ON public.employee_feedback;
CREATE POLICY "Employees create feedback for themselves"
ON public.employee_feedback
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL AND 
  (employee_id IS NULL OR employee_id = get_current_employee_id())
);

-- 4. Fix notifications: Only admins/HR can insert
DROP POLICY IF EXISTS "Allow system to insert notifications" ON public.notifications;
CREATE POLICY "Admins and HR insert notifications"
ON public.notifications
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- 5. Fix recognitions: Users create recognitions from themselves
DROP POLICY IF EXISTS "Authenticated users can create recognitions" ON public.recognitions;