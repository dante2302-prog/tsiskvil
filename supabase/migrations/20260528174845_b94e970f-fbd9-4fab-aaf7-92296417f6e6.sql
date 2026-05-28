
CREATE TABLE public.ai_document_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_ka TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ka TEXT,
  description_en TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  icon TEXT DEFAULT 'FileText',
  questions_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  system_prompt TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.ai_document_templates TO authenticated;
GRANT ALL ON public.ai_document_templates TO service_role;

ALTER TABLE public.ai_document_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Templates visible to authenticated"
ON public.ai_document_templates FOR SELECT TO authenticated
USING (is_active = true OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admin/HR insert templates"
ON public.ai_document_templates FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admin/HR update templates"
ON public.ai_document_templates FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admin delete templates"
ON public.ai_document_templates FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_ai_document_templates_updated_at
BEFORE UPDATE ON public.ai_document_templates
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.ai_generated_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  template_id UUID REFERENCES public.ai_document_templates(id) ON DELETE SET NULL,
  template_code TEXT NOT NULL,
  title TEXT NOT NULL,
  employee_id UUID,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  version INT NOT NULL DEFAULT 1,
  created_by UUID NOT NULL,
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_generated_documents TO authenticated;
GRANT ALL ON public.ai_generated_documents TO service_role;

ALTER TABLE public.ai_generated_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin/HR view generated documents"
ON public.ai_generated_documents FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admin/HR create documents"
ON public.ai_generated_documents FOR INSERT TO authenticated
WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')) AND created_by = auth.uid());

CREATE POLICY "Author or admin update documents"
ON public.ai_generated_documents FOR UPDATE TO authenticated
USING (created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Author or admin delete documents"
ON public.ai_generated_documents FOR DELETE TO authenticated
USING (created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_ai_generated_documents_updated_at
BEFORE UPDATE ON public.ai_generated_documents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_ai_gen_docs_template ON public.ai_generated_documents(template_code);
CREATE INDEX idx_ai_gen_docs_employee ON public.ai_generated_documents(employee_id);
CREATE INDEX idx_ai_gen_docs_created_by ON public.ai_generated_documents(created_by);

INSERT INTO public.ai_document_templates (code, name_ka, name_en, description_ka, description_en, category, icon, sort_order, questions_schema, system_prompt) VALUES
('internal_rules', 'შინაგანაწესი', 'Internal Regulations', 'კომპანიის შრომის შინაგანაწესი საქართველოს შრომის კოდექსის შესაბამისად', 'Company internal labor regulations per Georgian Labor Code', 'policy', 'BookText', 1,
'[
  {"key":"company_name","label":"კომპანიის სრული დასახელება","type":"text","required":true},
  {"key":"company_address","label":"იურიდიული მისამართი","type":"text","required":true},
  {"key":"director_name","label":"დირექტორის სახელი/გვარი","type":"text","required":true},
  {"key":"work_hours","label":"სამუშაო საათები (მაგ. 09:00-18:00)","type":"text","required":true},
  {"key":"work_days","label":"სამუშაო დღეები","type":"select","options":["ორშ-პარ","ორშ-შაბ","სხვა"],"required":true},
  {"key":"break_duration","label":"შესვენების ხანგრძლივობა (წუთი)","type":"number","required":true},
  {"key":"vacation_days","label":"ანაზღაურებადი შვებულების დღეები წელიწადში","type":"number","required":true,"default":24},
  {"key":"probation_period","label":"საცდელი ვადა (თვე)","type":"number","required":false,"default":6},
  {"key":"dress_code","label":"ჩაცმის წესი","type":"textarea","required":false},
  {"key":"remote_work","label":"დისტანციური მუშაობის წესი","type":"textarea","required":false}
]'::jsonb,
'შენ ხარ საქართველოს შრომის სამართლის ექსპერტი. შეადგინე სრულფასოვანი შრომის შინაგანაწესი 2010 წლის საქართველოს შრომის კოდექსის შესაბამისად. დოკუმენტი უნდა მოიცავდეს: ზოგად დებულებებს, სამუშაო დროს, შესვენებებს, შვებულებებს, დისციპლინურ პასუხისმგებლობას, შრომის უსაფრთხოებას, ხელფასს, შრომითი ურთიერთობის შეწყვეტას. გამოიყენე Markdown ფორმატი, სათაურები, ქვესათაურები, მუხლები.'),

('material_responsibility', 'მატერიალური პასუხისმგებლობის აქტი', 'Material Responsibility Act', 'თანამშრომლის მატერიალური პასუხისმგებლობის სრული ან კოლექტიური აქტი', 'Individual/collective material responsibility agreement', 'contract', 'ShieldCheck', 2,
'[
  {"key":"employer_name","label":"დამსაქმებლის დასახელება","type":"text","required":true},
  {"key":"employee_name","label":"თანამშრომლის სახელი/გვარი","type":"text","required":true},
  {"key":"employee_position","label":"თანამდებობა","type":"text","required":true},
  {"key":"responsibility_type","label":"პასუხისმგებლობის ტიპი","type":"select","options":["სრული ინდივიდუალური","კოლექტიური (ბრიგადული)","ნაწილობრივი"],"required":true},
  {"key":"assets_description","label":"მინდობილი ქონების აღწერა","type":"textarea","required":true},
  {"key":"start_date","label":"მოქმედების დაწყების თარიღი","type":"date","required":true}
]'::jsonb,
'შენ ხარ საქართველოს შრომის სამართლის ექსპერტი. შეადგინე მატერიალური პასუხისმგებლობის აქტი შრომის კოდექსისა და სამოქალაქო კოდექსის შესაბამისად. დოკუმენტი იყოს იურიდიულად ვალიდური, შეიცავდეს მხარეებს, საგანს, თანამშრომლის ვალდებულებებს, ზიანის ანაზღაურების წესს, მოქმედების ვადას, რეკვიზიტებს. Markdown ფორმატი.'),

('nda', 'კონფიდენციალურობის შეთანხმება (NDA)', 'Non-Disclosure Agreement', 'კონფიდენციალური ინფორმაციის გაუმჟღავნებლობის შესახებ შეთანხმება', 'NDA for confidential information protection', 'contract', 'Lock', 3,
'[
  {"key":"employer_name","label":"დამსაქმებლის დასახელება","type":"text","required":true},
  {"key":"employee_name","label":"თანამშრომლის სახელი/გვარი","type":"text","required":true},
  {"key":"confidential_scope","label":"კონფიდენციალური ინფორმაციის სფერო","type":"textarea","required":true},
  {"key":"duration_years","label":"მოქმედების ვადა (წელი დასაქმების შემდეგ)","type":"number","required":true,"default":3},
  {"key":"penalty_amount","label":"ჯარიმის ოდენობა დარღვევისთვის (₾)","type":"number","required":false}
]'::jsonb,
'შენ ხარ საქართველოს სამოქალაქო და შრომის სამართლის ექსპერტი. შეადგინე NDA — კონფიდენციალურობის შეთანხმება საქართველოს კანონმდებლობის შესაბამისად. დოკუმენტი მოიცავდეს: მხარეებს, კონფიდენციალური ინფორმაციის განმარტებას, ვალდებულებებს, გამონაკლისებს, ვადას, პასუხისმგებლობას, დავის გადაწყვეტას. Markdown.'),

('probation_contract', 'საცდელი ვადის ხელშეკრულება', 'Probation Period Contract', 'საცდელი ვადით დასაქმების ხელშეკრულება', 'Employment contract with probation period', 'contract', 'Clock', 4,
'[
  {"key":"employer_name","label":"დამსაქმებლის დასახელება","type":"text","required":true},
  {"key":"employee_name","label":"თანამშრომლის სახელი/გვარი","type":"text","required":true},
  {"key":"position","label":"თანამდებობა","type":"text","required":true},
  {"key":"probation_months","label":"საცდელი ვადა (თვე, მაქს 6)","type":"number","required":true,"default":3},
  {"key":"salary","label":"საცდელი ვადის ხელფასი (₾)","type":"number","required":true},
  {"key":"start_date","label":"დაწყების თარიღი","type":"date","required":true}
]'::jsonb,
'შენ ხარ საქართველოს შრომის სამართლის ექსპერტი. შეადგინე საცდელი ვადის შრომითი ხელშეკრულება შრომის კოდექსის მუხლი 9-ის შესაბამისად (მაქს. 6 თვე, წერილობითი, ანაზღაურებადი). მოიცავდეს: მხარეებს, საგანს, ვადას, ანაზღაურებას, შეწყვეტის წესს. Markdown.'),

('safety_instruction', 'შრომის უსაფრთხოების ინსტრუქცია', 'Occupational Safety Instruction', 'სამუშაო ადგილზე უსაფრთხოების წესების ინსტრუქცია', 'Workplace safety instruction', 'policy', 'HardHat', 5,
'[
  {"key":"company_name","label":"კომპანიის დასახელება","type":"text","required":true},
  {"key":"workplace_type","label":"სამუშაო ადგილის ტიპი","type":"select","options":["ოფისი","საწარმო","სამშენებლო ობიექტი","სამედიცინო დაწესებულება","სხვა"],"required":true},
  {"key":"hazards","label":"სპეციფიკური საფრთხეები","type":"textarea","required":false},
  {"key":"ppe_required","label":"საჭირო დამცავი საშუალებები","type":"textarea","required":false}
]'::jsonb,
'შენ ხარ შრომის უსაფრთხოების ექსპერტი საქართველოს კანონმდებლობის ცოდნით („შრომის უსაფრთხოების შესახებ" საქართველოს ორგანული კანონი). შეადგინე ინსტრუქცია: ზოგადი წესები, ხანძარსაწინააღმდეგო ღონისძიებები, პირველი დახმარება, ავარიული სიტუაციები, ინსტრუქტაჟის წესი. Markdown.'),

('contract_appendix_salary', 'ხელშეკრულების დანართი — ხელფასის ცვლილება', 'Contract Appendix — Salary Change', 'შრომითი ხელშეკრულების დანართი ხელფასის ცვლილების შესახებ', 'Employment contract appendix for salary change', 'appendix', 'FileEdit', 6,
'[
  {"key":"employer_name","label":"დამსაქმებლის დასახელება","type":"text","required":true},
  {"key":"employee_name","label":"თანამშრომლის სახელი/გვარი","type":"text","required":true},
  {"key":"contract_number","label":"ძირითადი ხელშეკრულების ნომერი","type":"text","required":true},
  {"key":"contract_date","label":"ძირითადი ხელშეკრულების თარიღი","type":"date","required":true},
  {"key":"old_salary","label":"ძველი ხელფასი (₾)","type":"number","required":true},
  {"key":"new_salary","label":"ახალი ხელფასი (₾)","type":"number","required":true},
  {"key":"effective_date","label":"ცვლილების ძალაში შესვლის თარიღი","type":"date","required":true},
  {"key":"reason","label":"ცვლილების მიზეზი","type":"textarea","required":false}
]'::jsonb,
'შენ ხარ საქართველოს შრომის სამართლის ექსპერტი. შეადგინე შრომითი ხელშეკრულების დანართი, რომელიც ცვლის ხელფასის პირობას. დანართი მიუთითებდეს ძირითად ხელშეკრულებაზე, ცვლადი მუხლის ძველ და ახალ რედაქციას, ძალაში შესვლის თარიღს, ხელმოწერებს. Markdown.');
