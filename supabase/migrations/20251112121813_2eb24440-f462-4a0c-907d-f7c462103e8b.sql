-- Add flag to track if user has changed their default password
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS has_changed_password BOOLEAN DEFAULT FALSE;

-- Set existing users with non-default setup as having changed password
UPDATE employees 
SET has_changed_password = TRUE 
WHERE created_at < NOW() - INTERVAL '1 day';