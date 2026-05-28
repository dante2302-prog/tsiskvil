-- Fix function search_path security issue
ALTER FUNCTION update_updated_at_column() SET search_path = public;