-- Enable realtime for tasks, leave_requests, business_trip_requests, and vehicle_requests
-- Skip notifications as it's already added
ALTER PUBLICATION supabase_realtime ADD TABLE public.tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.leave_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.business_trip_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.vehicle_requests;