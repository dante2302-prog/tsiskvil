export const ALL_TABLES = [
  'employees', 'departments', 'positions', 'attendance', 'leave_requests',
  'leave_types', 'contracts', 'contract_templates', 'documents', 'payroll',
  'payroll_details', 'payroll_components', 'salary_history', 'employee_benefits',
  'benefit_types', 'benefit_plans', 'employee_benefit_enrollments',
  'compensation', 'budget_plans', 'budget_expenses', 'announcements',
  'assets', 'candidates', 'job_vacancies', 'job_descriptions',
  'training_courses', 'training_sessions', 'training_enrollments',
  'disciplinary_actions', 'employee_evaluations', 'performance_reviews',
  'objectives', 'key_results', 'tasks', 'employee_schedules',
  'work_schedules', 'shift_schedules', 'shift_templates', 'schedule_templates',
  'public_holidays', 'office_locations', 'companies', 'organization_info',
  'notifications', 'badges', 'employee_badges', 'recognitions',
  'overtime_requests', 'vehicle_requests', 'business_trip_requests',
  'service_trips', 'contacts', 'deals', 'support_tickets',
  'onboarding_templates', 'onboarding_tasks', 'video_tutorials',
  'custom_roles', 'role_permissions', 'user_roles', 'profiles',
  'pension_payments', 'deduction_types', 'employee_deductions',
  'expense_categories', 'expense_requests',
];

const NEVER_EXPORT = new Set(['signify_user_tokens', 'integration_settings', 'background_job_config', 'herio_user_credentials', 'app_user_connections']);
const NEVER_RESTORE = new Set([...NEVER_EXPORT, 'audit_logs', 'user_roles']);

export function validateTables(value: unknown, restore = false): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(table =>
    typeof table === 'string' && ALL_TABLES.includes(table) &&
    !(restore ? NEVER_RESTORE : NEVER_EXPORT).has(table));
}

export function validRestoreData(value: unknown): value is Record<string, { rows: Record<string, unknown>[] }> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !validateTables(Object.keys(value), true)) return false;
  return Object.values(value).every(table => table && typeof table === 'object' &&
    Array.isArray(table.rows) && table.rows.every((row: unknown) => row && typeof row === 'object' && !Array.isArray(row)));
}