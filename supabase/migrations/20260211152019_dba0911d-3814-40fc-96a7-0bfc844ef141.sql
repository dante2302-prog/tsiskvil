
-- Only admin/hr_manager can access support tickets
CREATE POLICY "Admins can view tickets"
  ON public.support_tickets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );

CREATE POLICY "Admins can create tickets"
  ON public.support_tickets FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );

CREATE POLICY "Admins can update tickets"
  ON public.support_tickets FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );
