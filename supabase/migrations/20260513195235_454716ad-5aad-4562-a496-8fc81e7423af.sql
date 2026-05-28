
-- Employees filter indexes
CREATE INDEX IF NOT EXISTS idx_employees_status ON public.employees(status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_employees_department ON public.employees(department) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_employees_user_id ON public.employees(user_id);
CREATE INDEX IF NOT EXISTS idx_employees_full_name_trgm ON public.employees USING gin (full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_employees_email_trgm ON public.employees USING gin (email gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_employees_position_trgm ON public.employees USING gin (position gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_employees_created_at ON public.employees(created_at DESC);

-- Attendance composite indexes (most queried by employee+date)
CREATE INDEX IF NOT EXISTS idx_attendance_employee_date ON public.attendance(employee_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON public.attendance(status);

-- Leave requests
CREATE INDEX IF NOT EXISTS idx_leave_requests_employee ON public.leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON public.leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_leave_requests_dates ON public.leave_requests(start_date, end_date);

-- Payroll
CREATE INDEX IF NOT EXISTS idx_payroll_employee ON public.payroll(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_period ON public.payroll(year DESC, month DESC);

-- Notifications (heaviest table)
CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- Tasks
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to_status ON public.tasks(assigned_to, status);

-- pg_trgm extension required for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;
