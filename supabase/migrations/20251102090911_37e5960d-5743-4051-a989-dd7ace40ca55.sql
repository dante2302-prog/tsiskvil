-- Fix security definer views by adding security_invoker option

-- Drop and recreate hr_metrics view with security_invoker
DROP VIEW IF EXISTS public.hr_metrics CASCADE;

CREATE VIEW public.hr_metrics
WITH (security_invoker=on)
AS
SELECT 
  -- Active employees
  (SELECT COUNT(*)::int FROM employees WHERE status = 'active') as active_employees,
  
  -- Employees on leave
  (SELECT COUNT(*)::int FROM employees WHERE status = 'on_leave') as employees_on_leave,
  
  -- New hires in last 30 days
  (SELECT COUNT(*)::int FROM employees WHERE hire_date >= CURRENT_DATE - INTERVAL '30 days') as new_hires_last_30_days,
  
  -- Terminations in last 30 days
  (SELECT COUNT(*)::int FROM employees WHERE status = 'inactive' AND termination_date >= CURRENT_DATE - INTERVAL '30 days') as terminations_last_30_days,
  
  -- Open vacancies
  (SELECT COUNT(*)::int FROM job_vacancies WHERE status = 'open') as open_vacancies,
  
  -- Filled vacancies in last 30 days
  (SELECT COUNT(*)::int FROM job_vacancies WHERE status = 'filled' AND filled_date >= CURRENT_DATE - INTERVAL '30 days') as filled_vacancies_last_30_days,
  
  -- Average time to fill (in days)
  (SELECT COALESCE(AVG(EXTRACT(day FROM age(closed_date::timestamp, opened_date::timestamp))), 0)::int 
   FROM job_vacancies WHERE closed_date IS NOT NULL) as avg_time_to_fill,
  
  -- Applications in last 30 days
  (SELECT COUNT(*)::int FROM candidates WHERE applied_date >= CURRENT_DATE - INTERVAL '30 days') as applications_last_30_days,
  
  -- Hired in last 30 days
  (SELECT COUNT(*)::int FROM candidates WHERE status = 'hired' AND applied_date >= CURRENT_DATE - INTERVAL '30 days') as hired_last_30_days,
  
  -- Present today
  (SELECT COUNT(*)::int FROM attendance WHERE date = CURRENT_DATE AND status = 'present') as present_today,
  
  -- Absent today
  (SELECT COUNT(*)::int FROM attendance WHERE date = CURRENT_DATE AND status = 'absent') as absent_today,
  
  -- Late today (after 9 AM)
  (SELECT COUNT(*)::int FROM attendance WHERE date = CURRENT_DATE AND check_in > '09:00:00') as late_today,
  
  -- Pending leave requests
  (SELECT COUNT(*)::int FROM leave_requests WHERE status = 'pending') as pending_leave_requests,
  
  -- Employees currently on approved leave
  (SELECT COUNT(*)::int FROM leave_requests 
   WHERE status = 'approved' 
   AND CURRENT_DATE >= start_date 
   AND CURRENT_DATE <= end_date) as employees_on_leave_now;