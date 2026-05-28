-- Create a view for HR metrics
CREATE OR REPLACE VIEW hr_metrics AS
SELECT 
  -- Employee counts
  (SELECT COUNT(*)::INTEGER FROM employees WHERE status = 'active') as active_employees,
  (SELECT COUNT(*)::INTEGER FROM employees WHERE status = 'on_leave') as employees_on_leave,
  (SELECT COUNT(*)::INTEGER FROM employees WHERE hire_date >= CURRENT_DATE - INTERVAL '30 days') as new_hires_last_30_days,
  (SELECT COUNT(*)::INTEGER FROM employees WHERE status = 'inactive' AND termination_date >= CURRENT_DATE - INTERVAL '30 days') as terminations_last_30_days,
  
  -- Vacancy metrics
  (SELECT COUNT(*)::INTEGER FROM job_vacancies WHERE status = 'open') as open_vacancies,
  (SELECT COUNT(*)::INTEGER FROM job_vacancies WHERE status = 'filled' AND filled_date >= CURRENT_DATE - INTERVAL '30 days') as filled_vacancies_last_30_days,
  (SELECT COALESCE(AVG(EXTRACT(DAY FROM AGE(closed_date, opened_date))), 0)::INTEGER 
   FROM job_vacancies WHERE closed_date IS NOT NULL) as avg_time_to_fill,
  
  -- Recruitment metrics
  (SELECT COUNT(*)::INTEGER FROM candidates WHERE applied_date >= CURRENT_DATE - INTERVAL '30 days') as applications_last_30_days,
  (SELECT COUNT(*)::INTEGER FROM candidates WHERE status = 'hired' AND applied_date >= CURRENT_DATE - INTERVAL '30 days') as hired_last_30_days,
  
  -- Attendance metrics
  (SELECT COUNT(*)::INTEGER FROM attendance WHERE date = CURRENT_DATE AND status = 'present') as present_today,
  (SELECT COUNT(*)::INTEGER FROM attendance WHERE date = CURRENT_DATE AND status = 'absent') as absent_today,
  (SELECT COUNT(*)::INTEGER FROM attendance WHERE date = CURRENT_DATE AND check_in > '09:00:00'::TIME) as late_today,
  
  -- Leave metrics
  (SELECT COUNT(*)::INTEGER FROM leave_requests WHERE status = 'pending') as pending_leave_requests,
  (SELECT COUNT(*)::INTEGER FROM leave_requests WHERE status = 'approved' AND CURRENT_DATE BETWEEN start_date AND end_date) as employees_on_leave_now;

-- Grant access to the view
GRANT SELECT ON hr_metrics TO authenticated;

COMMENT ON VIEW hr_metrics IS 'Aggregated HR metrics for dashboard';