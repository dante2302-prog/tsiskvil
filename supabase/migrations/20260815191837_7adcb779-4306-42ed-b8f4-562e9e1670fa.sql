REVOKE ALL ON FUNCTION public.refresh_salary_benchmarks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refresh_salary_benchmarks() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.travel_booking_prepare() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.travel_booking_create_expense() FROM PUBLIC, anon;