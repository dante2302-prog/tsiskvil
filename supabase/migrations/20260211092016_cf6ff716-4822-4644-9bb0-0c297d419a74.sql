
-- Fix all non-CASCADE foreign keys referencing auth.users to allow user deletion

-- contacts
ALTER TABLE public.contacts DROP CONSTRAINT IF EXISTS contacts_created_by_fkey;
ALTER TABLE public.contacts ADD CONSTRAINT contacts_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- deals
ALTER TABLE public.deals DROP CONSTRAINT IF EXISTS deals_created_by_fkey;
ALTER TABLE public.deals ADD CONSTRAINT deals_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- attendance
ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS attendance_justified_by_fkey;
ALTER TABLE public.attendance ADD CONSTRAINT attendance_justified_by_fkey FOREIGN KEY (justified_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- work_schedules
ALTER TABLE public.work_schedules DROP CONSTRAINT IF EXISTS work_schedules_created_by_fkey;
ALTER TABLE public.work_schedules ADD CONSTRAINT work_schedules_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- notifications
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_user_id_fkey;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_created_by_fkey;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- document_templates
ALTER TABLE public.document_templates DROP CONSTRAINT IF EXISTS document_templates_created_by_fkey;
ALTER TABLE public.document_templates ADD CONSTRAINT document_templates_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- leave_types
ALTER TABLE public.leave_types DROP CONSTRAINT IF EXISTS leave_types_created_by_fkey;
ALTER TABLE public.leave_types ADD CONSTRAINT leave_types_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- document_policies
ALTER TABLE public.document_policies DROP CONSTRAINT IF EXISTS document_policies_created_by_fkey;
ALTER TABLE public.document_policies ADD CONSTRAINT document_policies_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- employee_history
ALTER TABLE public.employee_history DROP CONSTRAINT IF EXISTS employee_history_created_by_fkey;
ALTER TABLE public.employee_history ADD CONSTRAINT employee_history_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- contracts
ALTER TABLE public.contracts DROP CONSTRAINT IF EXISTS contracts_created_by_fkey;
ALTER TABLE public.contracts ADD CONSTRAINT contracts_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- departments
ALTER TABLE public.departments DROP CONSTRAINT IF EXISTS departments_created_by_fkey;
ALTER TABLE public.departments ADD CONSTRAINT departments_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- positions
ALTER TABLE public.positions DROP CONSTRAINT IF EXISTS positions_created_by_fkey;
ALTER TABLE public.positions ADD CONSTRAINT positions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- payroll_components
ALTER TABLE public.payroll_components DROP CONSTRAINT IF EXISTS payroll_components_created_by_fkey;
ALTER TABLE public.payroll_components ADD CONSTRAINT payroll_components_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- attendance_devices
ALTER TABLE public.attendance_devices DROP CONSTRAINT IF EXISTS attendance_devices_created_by_fkey;
ALTER TABLE public.attendance_devices ADD CONSTRAINT attendance_devices_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- budget_plans
ALTER TABLE public.budget_plans DROP CONSTRAINT IF EXISTS budget_plans_submitted_by_fkey;
ALTER TABLE public.budget_plans ADD CONSTRAINT budget_plans_submitted_by_fkey FOREIGN KEY (submitted_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.budget_plans DROP CONSTRAINT IF EXISTS budget_plans_created_by_fkey;
ALTER TABLE public.budget_plans ADD CONSTRAINT budget_plans_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.budget_plans DROP CONSTRAINT IF EXISTS budget_plans_approved_by_fkey;
ALTER TABLE public.budget_plans ADD CONSTRAINT budget_plans_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- job_vacancies
ALTER TABLE public.job_vacancies DROP CONSTRAINT IF EXISTS job_vacancies_created_by_fkey;
ALTER TABLE public.job_vacancies ADD CONSTRAINT job_vacancies_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- announcements
ALTER TABLE public.announcements DROP CONSTRAINT IF EXISTS announcements_created_by_fkey;
ALTER TABLE public.announcements ADD CONSTRAINT announcements_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- vehicle_requests
ALTER TABLE public.vehicle_requests DROP CONSTRAINT IF EXISTS vehicle_requests_approved_by_fkey;
ALTER TABLE public.vehicle_requests ADD CONSTRAINT vehicle_requests_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.vehicle_requests DROP CONSTRAINT IF EXISTS vehicle_requests_user_id_fkey;
ALTER TABLE public.vehicle_requests ADD CONSTRAINT vehicle_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- business_trip_requests
ALTER TABLE public.business_trip_requests DROP CONSTRAINT IF EXISTS business_trip_requests_user_id_fkey;
ALTER TABLE public.business_trip_requests ADD CONSTRAINT business_trip_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.business_trip_requests DROP CONSTRAINT IF EXISTS business_trip_requests_approved_by_fkey;
ALTER TABLE public.business_trip_requests ADD CONSTRAINT business_trip_requests_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- ui_texts
ALTER TABLE public.ui_texts DROP CONSTRAINT IF EXISTS ui_texts_created_by_fkey;
ALTER TABLE public.ui_texts ADD CONSTRAINT ui_texts_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- chat_rooms
ALTER TABLE public.chat_rooms DROP CONSTRAINT IF EXISTS chat_rooms_created_by_fkey;
ALTER TABLE public.chat_rooms ADD CONSTRAINT chat_rooms_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- audit_logs
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_user_id_fkey;
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

-- security_incidents
ALTER TABLE public.security_incidents DROP CONSTRAINT IF EXISTS security_incidents_reported_by_fkey;
ALTER TABLE public.security_incidents ADD CONSTRAINT security_incidents_reported_by_fkey FOREIGN KEY (reported_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.security_incidents DROP CONSTRAINT IF EXISTS security_incidents_assigned_to_fkey;
ALTER TABLE public.security_incidents ADD CONSTRAINT security_incidents_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES auth.users(id) ON DELETE SET NULL;

-- data_retention_policies
ALTER TABLE public.data_retention_policies DROP CONSTRAINT IF EXISTS data_retention_policies_created_by_fkey;
ALTER TABLE public.data_retention_policies ADD CONSTRAINT data_retention_policies_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- compliance_reports
ALTER TABLE public.compliance_reports DROP CONSTRAINT IF EXISTS compliance_reports_approved_by_fkey;
ALTER TABLE public.compliance_reports ADD CONSTRAINT compliance_reports_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.compliance_reports DROP CONSTRAINT IF EXISTS compliance_reports_generated_by_fkey;
ALTER TABLE public.compliance_reports ADD CONSTRAINT compliance_reports_generated_by_fkey FOREIGN KEY (generated_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- data_classifications
ALTER TABLE public.data_classifications DROP CONSTRAINT IF EXISTS data_classifications_created_by_fkey;
ALTER TABLE public.data_classifications ADD CONSTRAINT data_classifications_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- onboarding_templates
ALTER TABLE public.onboarding_templates DROP CONSTRAINT IF EXISTS onboarding_templates_created_by_fkey;
ALTER TABLE public.onboarding_templates ADD CONSTRAINT onboarding_templates_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- employee_onboarding
ALTER TABLE public.employee_onboarding DROP CONSTRAINT IF EXISTS employee_onboarding_created_by_fkey;
ALTER TABLE public.employee_onboarding ADD CONSTRAINT employee_onboarding_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- onboarding_task_completion
ALTER TABLE public.onboarding_task_completion DROP CONSTRAINT IF EXISTS onboarding_task_completion_completed_by_fkey;
ALTER TABLE public.onboarding_task_completion ADD CONSTRAINT onboarding_task_completion_completed_by_fkey FOREIGN KEY (completed_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- review_cycles
ALTER TABLE public.review_cycles DROP CONSTRAINT IF EXISTS review_cycles_created_by_fkey;
ALTER TABLE public.review_cycles ADD CONSTRAINT review_cycles_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- wellness_surveys
ALTER TABLE public.wellness_surveys DROP CONSTRAINT IF EXISTS wellness_surveys_created_by_fkey;
ALTER TABLE public.wellness_surveys ADD CONSTRAINT wellness_surveys_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- budget_expenses
ALTER TABLE public.budget_expenses DROP CONSTRAINT IF EXISTS budget_expenses_approved_by_fkey;
ALTER TABLE public.budget_expenses ADD CONSTRAINT budget_expenses_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.budget_expenses DROP CONSTRAINT IF EXISTS budget_expenses_created_by_fkey;
ALTER TABLE public.budget_expenses ADD CONSTRAINT budget_expenses_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- pension_payments
ALTER TABLE public.pension_payments DROP CONSTRAINT IF EXISTS pension_payments_created_by_fkey;
ALTER TABLE public.pension_payments ADD CONSTRAINT pension_payments_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- organization_info
ALTER TABLE public.organization_info DROP CONSTRAINT IF EXISTS organization_info_created_by_fkey;
ALTER TABLE public.organization_info ADD CONSTRAINT organization_info_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- shift_schedules
ALTER TABLE public.shift_schedules DROP CONSTRAINT IF EXISTS shift_schedules_created_by_fkey;
ALTER TABLE public.shift_schedules ADD CONSTRAINT shift_schedules_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- sms_logs
ALTER TABLE public.sms_logs DROP CONSTRAINT IF EXISTS sms_logs_sent_by_user_id_fkey;
ALTER TABLE public.sms_logs ADD CONSTRAINT sms_logs_sent_by_user_id_fkey FOREIGN KEY (sent_by_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

-- schedule_templates
ALTER TABLE public.schedule_templates DROP CONSTRAINT IF EXISTS schedule_templates_created_by_fkey;
ALTER TABLE public.schedule_templates ADD CONSTRAINT schedule_templates_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- companies
ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_created_by_fkey;
ALTER TABLE public.companies ADD CONSTRAINT companies_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- compensation
ALTER TABLE public.compensation DROP CONSTRAINT IF EXISTS compensation_created_by_fkey;
ALTER TABLE public.compensation ADD CONSTRAINT compensation_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.compensation DROP CONSTRAINT IF EXISTS compensation_approved_by_fkey;
ALTER TABLE public.compensation ADD CONSTRAINT compensation_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- contract_templates
ALTER TABLE public.contract_templates DROP CONSTRAINT IF EXISTS contract_templates_created_by_fkey;
ALTER TABLE public.contract_templates ADD CONSTRAINT contract_templates_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- video_tutorials
ALTER TABLE public.video_tutorials DROP CONSTRAINT IF EXISTS video_tutorials_created_by_fkey;
ALTER TABLE public.video_tutorials ADD CONSTRAINT video_tutorials_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- custom_roles
ALTER TABLE public.custom_roles DROP CONSTRAINT IF EXISTS custom_roles_created_by_fkey;
ALTER TABLE public.custom_roles ADD CONSTRAINT custom_roles_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- point_transactions
ALTER TABLE public.point_transactions DROP CONSTRAINT IF EXISTS point_transactions_created_by_fkey;
ALTER TABLE public.point_transactions ADD CONSTRAINT point_transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- team_challenges
ALTER TABLE public.team_challenges DROP CONSTRAINT IF EXISTS team_challenges_created_by_fkey;
ALTER TABLE public.team_challenges ADD CONSTRAINT team_challenges_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- reward_catalog
ALTER TABLE public.reward_catalog DROP CONSTRAINT IF EXISTS reward_catalog_created_by_fkey;
ALTER TABLE public.reward_catalog ADD CONSTRAINT reward_catalog_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- reward_redemptions
ALTER TABLE public.reward_redemptions DROP CONSTRAINT IF EXISTS reward_redemptions_approved_by_fkey;
ALTER TABLE public.reward_redemptions ADD CONSTRAINT reward_redemptions_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- encryption_access_log
ALTER TABLE public.encryption_access_log DROP CONSTRAINT IF EXISTS encryption_access_log_user_id_fkey;
ALTER TABLE public.encryption_access_log ADD CONSTRAINT encryption_access_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- advertisements
ALTER TABLE public.advertisements DROP CONSTRAINT IF EXISTS advertisements_created_by_fkey;
ALTER TABLE public.advertisements ADD CONSTRAINT advertisements_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;

-- sensitive_data_access_log
ALTER TABLE public.sensitive_data_access_log DROP CONSTRAINT IF EXISTS sensitive_data_access_log_user_id_fkey;
ALTER TABLE public.sensitive_data_access_log ADD CONSTRAINT sensitive_data_access_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
