-- Add new fields to employees table
ALTER TABLE employees
ADD COLUMN IF NOT EXISTS turnstile_card_number TEXT,
ADD COLUMN IF NOT EXISTS attendance_method TEXT DEFAULT 'mobile',
ADD COLUMN IF NOT EXISTS residency_status TEXT DEFAULT 'resident',
ADD COLUMN IF NOT EXISTS foreign_country TEXT,
ADD COLUMN IF NOT EXISTS lateness_control_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS receive_lateness_sms BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS receive_subordinate_lateness_sms BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS show_phone_on_list BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS show_email_on_list BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS is_pension_payer BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS employee_comment TEXT;