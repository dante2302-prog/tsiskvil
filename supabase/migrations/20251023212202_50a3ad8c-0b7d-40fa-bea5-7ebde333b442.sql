-- Add department_manager role to enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'department_manager';