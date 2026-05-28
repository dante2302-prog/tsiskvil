-- Create contract templates table
CREATE TABLE IF NOT EXISTS public.contract_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contract_type TEXT NOT NULL,
  template_content TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.contract_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins and HR can manage contract templates"
ON public.contract_templates FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Anyone can view active templates"
ON public.contract_templates FOR SELECT
USING (is_active = true);

-- Add trigger for updated_at
CREATE TRIGGER update_contract_templates_updated_at
BEFORE UPDATE ON public.contract_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default templates
INSERT INTO public.contract_templates (name, contract_type, template_content, description) VALUES
('სტანდარტული მუდმივი ხელშეკრულება', 'permanent', 
'შრომითი ხელშეკრულება №{contract_number}

1. ხელშეკრულების მხარეები

დამსაქმებელი: [კომპანიის სახელწოდება]
მისამართი: [კომპანიის მისამართი]
საიდენტიფიკაციო კოდი: [ს/კ]

დასაქმებული: {employee_name}
პირადი ნომერი: [პირადი ნომერი]
მისამართი: [მისამართი]

2. ხელშეკრულების საგანი

დამსაქმებელი იღებს სამუშაოდ დასაქმებულს {position} თანამდებობაზე.

3. ხელშეკრულების მოქმედების ვადა

ხელშეკრულება ძალაში შედის {start_date} და დაწერილია განუსაზღვრელი ვადით.

4. სამუშაო ადგილი და სამუშაო დრო

სამუშაო ადგილი: [სამუშაო ადგილი]
სამუშაო დრო: კვირაში 40 საათი, ორშაბათიდან პარასკევამდე

5. ანაზღაურება

თვიური ხელფასი: {salary} ₾
გადახდა ხდება ყოველთვიურად, თვის ბოლოს.

6. უფლება-მოვალეობები

დასაქმებული ვალდებულია:
- კეთილსინდისიერად და ხარისხიანად შეასრულოს სამუშაო მოვალეობები
- დაიცვას შინაგანაწესი და სამუშაო დისციპლინა
- დაიცვას კომერციული საიდუმლოება

დამსაქმებელი ვალდებულია:
- უზრუნველყოს უსაფრთხო სამუშაო პირობები
- დროულად გადაიხადოს ანაზღაურება
- დაიცვას შრომის კოდექსით გათვალისწინებული უფლებები

7. დამატებითი პირობები

{additional_terms}

დამსაქმებელი: _________________
დასაქმებული: _________________

თარიღი: {current_date}', 
'სტანდარტული მუდმივი ხელშეკრულება საქართველოს შრომის კოდექსის შესაბამისად'),

('ვადიანი შრომითი ხელშეკრულება', 'fixed_term',
'ვადიანი შრომითი ხელშეკრულება №{contract_number}

1. ხელშეკრულების მხარეები

დამსაქმებელი: [კომპანიის სახელწოდება]
დასაქმებული: {employee_name}

2. ხელშეკრულების საგანი

დამსაქმებელი იღებს სამუშაოდ დასაქმებულს {position} თანამდებობაზე.

3. ხელშეკრულების მოქმედების ვადა

ხელშეკრულება ძალაში შედის {start_date} და მოქმედებს {end_date}-მდე.

4. ანაზღაურება

თვიური ხელფასი: {salary} ₾

5. ხელშეკრულების შეწყვეტა

ხელშეკრულება შეწყდება {end_date} ან შრომის კოდექსით გათვალისწინებულ შემთხვევებში.

{additional_terms}

დამსაქმებელი: _________________
დასაქმებული: _________________

თარიღი: {current_date}',
'ვადიანი შრომითი ხელშეკრულება კონკრეტული პროექტისთვის'),

('საცდელი ვადის ხელშეკრულება', 'probation',
'შრომითი ხელშეკრულება საცდელი ვადით №{contract_number}

1. ხელშეკრულების მხარეები

დამსაქმებელი: [კომპანიის სახელწოდება]
დასაქმებული: {employee_name}

2. ხელშეკრულების საგანი

დამსაქმებელი იღებს სამუშაოდ დასაქმებულს {position} თანამდებობაზე საცდელი ვადით.

3. საცდელი ვადა

საცდელი ვადა განისაზღვრება 3 თვით, {start_date}-დან {end_date}-მდე.

საცდელი ვადის დასრულების შემდეგ:
- წარმატების შემთხვევაში გაფორმდება მუდმივი ხელშეკრულება
- ან ხელშეკრულება შეწყდება დამსაქმებლის გადაწყვეტილებით

4. ანაზღაურება

საცდელი ვადის განმავლობაში თვიური ხელფასი: {salary} ₾

5. უფლება-მოვალეობები

საცდელი ვადის განმავლობაში დასაქმებული ვალდებულია დაიცვას ყველა შინაგანაწესი და 
გამოიჩინოს პროფესიონალიზმი თავის სამუშაოში.

{additional_terms}

დამსაქმებელი: _________________
დასაქმებული: _________________

თარიღი: {current_date}',
'საცდელი ვადის ხელშეკრულება ახალი თანამშრომლებისთვის');
