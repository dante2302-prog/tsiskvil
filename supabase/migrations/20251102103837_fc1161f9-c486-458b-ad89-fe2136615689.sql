-- Ensure notifications table policies and columns
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS is_read boolean NOT NULL DEFAULT false;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS user_id uuid;

-- Ensure realtime settings
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;

-- Recreate triggers idempotently
DROP TRIGGER IF EXISTS trg_notify_new_task ON public.tasks;
CREATE TRIGGER trg_notify_new_task
AFTER INSERT ON public.tasks
FOR EACH ROW EXECUTE FUNCTION public.notify_new_task();

DROP TRIGGER IF EXISTS trg_notify_leave_request ON public.leave_requests;
CREATE TRIGGER trg_notify_leave_request
AFTER INSERT ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.notify_leave_request();

DROP TRIGGER IF EXISTS trg_notify_vehicle_request ON public.vehicle_requests;
CREATE TRIGGER trg_notify_vehicle_request
AFTER INSERT ON public.vehicle_requests
FOR EACH ROW EXECUTE FUNCTION public.notify_vehicle_request();

DROP TRIGGER IF EXISTS trg_notify_business_trip_request ON public.business_trip_requests;
CREATE TRIGGER trg_notify_business_trip_request
AFTER INSERT ON public.business_trip_requests
FOR EACH ROW EXECUTE FUNCTION public.notify_business_trip_request();