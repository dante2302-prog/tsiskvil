-- Add description and conditions fields to schedule_templates table
ALTER TABLE public.schedule_templates 
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS conditions TEXT;

-- Update existing templates with descriptions and conditions
UPDATE public.schedule_templates 
SET description = 'სტანდარტული სამუშაო გრაფიკი 40 საათი კვირაში, შაბათ-კვირა დასვენება',
    conditions = 'სამუშაო საათები: 09:00-18:00, შესვენება 1 საათი, შაბათ-კვირა არასამუშაო დღეები'
WHERE name = 'ფიქსირებული';

UPDATE public.schedule_templates 
SET description = 'ცვლადი სამუშაო გრაფიკი ცვლების მიხედვით',
    conditions = 'სამუშაო საათები განისაზღვრება ყოველდღიურად ცვლების გრაფიკის მიხედვით. შესაძლებელია დილის, საღამოს და ღამის ცვლები'
WHERE name = 'ცვლადი';

UPDATE public.schedule_templates 
SET description = 'ტაბელური აღრიცხვის სამუშაო გრაფიკი',
    conditions = 'სამუშაო საათები აისახება ტაბელში. შესაძლებელია დასწრების მოქნილი გრაფიკი'
WHERE name = 'ტაბელური';