-- Update schedule template names to remove parenthetical text
UPDATE public.schedule_templates 
SET name = 'ფიქსირებული'
WHERE name = 'ფიქსირებული გრაფიკი (40 საათი)';

UPDATE public.schedule_templates 
SET name = 'ცვლადი'
WHERE name = 'ცვლადი გრაფიკი (ცვლები)';

UPDATE public.schedule_templates 
SET name = 'ტაბელური'
WHERE name = 'ტაბელური გრაფიკი';