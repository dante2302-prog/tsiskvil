
-- Attach trigger to auth.users so new signups get employee + profile + role rows
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS on_auth_user_created_employee ON auth.users;
CREATE TRIGGER on_auth_user_created_employee
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_employee_signup();

-- Backfill: create employee record for the existing user
INSERT INTO public.employees (id, user_id, full_name, email, position, status, hire_date, created_at, updated_at)
SELECT gen_random_uuid(), u.id, COALESCE(u.raw_user_meta_data->>'full_name', u.email), u.email, 'თანამშრომელი', 'active', CURRENT_DATE, NOW(), NOW()
FROM auth.users u
WHERE u.id = '2a8e505a-315b-4cf9-bb18-a7e8c26ec5f3'
ON CONFLICT (email) DO UPDATE SET user_id = EXCLUDED.user_id;
