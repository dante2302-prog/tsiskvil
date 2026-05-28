
DROP POLICY IF EXISTS "System can insert herio sync log" ON public.herio_sync_log;

CREATE POLICY "Insert own or system herio sync log"
  ON public.herio_sync_log FOR INSERT
  WITH CHECK (
    user_id IS NULL 
    OR user_id = auth.uid() 
    OR has_role(auth.uid(), 'admin'::app_role)
  );
