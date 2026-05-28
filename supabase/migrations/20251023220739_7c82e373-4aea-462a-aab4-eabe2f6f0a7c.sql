-- Fix security definer view issue by recreating department_hierarchy view with security_invoker
DROP VIEW IF EXISTS public.department_hierarchy CASCADE;

CREATE VIEW public.department_hierarchy
WITH (security_invoker=on)
AS
WITH RECURSIVE dept_tree AS (
  -- Base case: top-level departments (no parent)
  SELECT 
    id,
    name,
    parent_department_id,
    manager_id,
    budget,
    0 as level,
    ARRAY[id] as path
  FROM departments
  WHERE parent_department_id IS NULL
  
  UNION ALL
  
  -- Recursive case: child departments
  SELECT 
    d.id,
    d.name,
    d.parent_department_id,
    d.manager_id,
    d.budget,
    dt.level + 1,
    dt.path || d.id
  FROM departments d
  INNER JOIN dept_tree dt ON d.parent_department_id = dt.id
)
SELECT * FROM dept_tree;