-- Make storage buckets private for sensitive data

UPDATE storage.buckets 
SET public = false 
WHERE id IN ('documents', 'employee-contracts');