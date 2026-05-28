-- Add Georgian key field to ui_texts
ALTER TABLE public.ui_texts ADD COLUMN IF NOT EXISTS key_ka TEXT;

-- Update existing records with Georgian translations
UPDATE public.ui_texts SET key_ka = 
  CASE key
    -- General
    WHEN 'general.welcome' THEN 'ზოგადი.მისალმება'
    WHEN 'general.save' THEN 'ზოგადი.შენახვა'
    WHEN 'general.cancel' THEN 'ზოგადი.გაუქმება'
    WHEN 'general.delete' THEN 'ზოგადი.წაშლა'
    WHEN 'general.edit' THEN 'ზოგადი.რედაქტირება'
    WHEN 'general.search' THEN 'ზოგადი.ძებნა'
    WHEN 'general.filter' THEN 'ზოგადი.ფილტრი'
    WHEN 'general.export' THEN 'ზოგადი.ექსპორტი'
    WHEN 'general.import' THEN 'ზოგადი.იმპორტი'
    WHEN 'general.add' THEN 'ზოგადი.დამატება'
    WHEN 'general.view' THEN 'ზოგადი.ნახვა'
    WHEN 'general.close' THEN 'ზოგადი.დახურვა'
    WHEN 'general.confirm' THEN 'ზოგადი.დადასტურება'
    WHEN 'general.loading' THEN 'ზოგადი.იტვირთება'
    WHEN 'general.no_data' THEN 'ზოგადი.მონაცემები_არ_არის'
    
    -- Contacts
    WHEN 'contacts.title' THEN 'კონტაქტები.სათაური'
    WHEN 'contacts.add_contact' THEN 'კონტაქტები.კონტაქტის_დამატება'
    WHEN 'contacts.company_name' THEN 'კონტაქტები.კომპანიის_სახელი'
    WHEN 'contacts.contact_person' THEN 'კონტაქტები.საკონტაქტო_პირი'
    WHEN 'contacts.email' THEN 'კონტაქტები.ელფოსტა'
    WHEN 'contacts.phone' THEN 'კონტაქტები.ტელეფონი'
    WHEN 'contacts.address' THEN 'კონტაქტები.მისამართი'
    WHEN 'contacts.status' THEN 'კონტაქტები.სტატუსი'
    WHEN 'contacts.notes' THEN 'კონტაქტები.შენიშვნები'
    WHEN 'contacts.active' THEN 'კონტაქტები.აქტიური'
    WHEN 'contacts.inactive' THEN 'კონტაქტები.არააქტიური'
    
    -- Employees
    WHEN 'employees.title' THEN 'თანამშრომლები.სათაური'
    WHEN 'employees.add_employee' THEN 'თანამშრომლები.თანამშრომლის_დამატება'
    WHEN 'employees.full_name' THEN 'თანამშრომლები.სახელი_გვარი'
    WHEN 'employees.position' THEN 'თანამშრომლები.პოზიცია'
    WHEN 'employees.department' THEN 'თანამშრომლები.დეპარტამენტი'
    WHEN 'employees.salary' THEN 'თანამშრომლები.ხელფასი'
    WHEN 'employees.hire_date' THEN 'თანამშრომლები.დაქირავების_თარიღი'
    WHEN 'employees.status' THEN 'თანამშრომლები.სტატუსი'
    WHEN 'employees.active' THEN 'თანამშრომლები.აქტიური'
    WHEN 'employees.terminated' THEN 'თანამშრომლები.გათავისუფლებული'
    WHEN 'employees.import_excel' THEN 'თანამშრომლები.ექსელიდან_იმპორტი'
    
    -- Payroll
    WHEN 'payroll.title' THEN 'ხელფასები.სათაური'
    WHEN 'payroll.month' THEN 'ხელფასები.თვე'
    WHEN 'payroll.year' THEN 'ხელფასები.წელი'
    WHEN 'payroll.base_salary' THEN 'ხელფასები.საბაზო_ხელფასი'
    WHEN 'payroll.bonuses' THEN 'ხელფასები.პრემიები'
    WHEN 'payroll.deductions' THEN 'ხელფასები.დაკავებები'
    WHEN 'payroll.net_salary' THEN 'ხელფასები.წმინდა_ხელფასი'
    WHEN 'payroll.status' THEN 'ხელფასები.სტატუსი'
    WHEN 'payroll.draft' THEN 'ხელფასები.მონახაზი'
    WHEN 'payroll.approved' THEN 'ხელფასები.დამტკიცებული'
    WHEN 'payroll.paid' THEN 'ხელფასები.გადახდილი'
    
    -- Attendance
    WHEN 'attendance.title' THEN 'დასწრება.სათაური'
    WHEN 'attendance.date' THEN 'დასწრება.თარიღი'
    WHEN 'attendance.check_in' THEN 'დასწრება.შემოსვლა'
    WHEN 'attendance.check_out' THEN 'დასწრება.გასვლა'
    WHEN 'attendance.status' THEN 'დასწრება.სტატუსი'
    WHEN 'attendance.present' THEN 'დასწრება.დამსწრე'
    WHEN 'attendance.absent' THEN 'დასწრება.არდამსწრე'
    WHEN 'attendance.late' THEN 'დასწრება.გვიან'
    WHEN 'attendance.on_leave' THEN 'დასწრება.შვებულებაზე'
    
    -- Documents
    WHEN 'documents.title' THEN 'დოკუმენტები.სათაური'
    WHEN 'documents.upload' THEN 'დოკუმენტები.ატვირთვა'
    WHEN 'documents.category' THEN 'დოკუმენტები.კატეგორია'
    WHEN 'documents.description' THEN 'დოკუმენტები.აღწერა'
    
    -- Notifications
    WHEN 'notifications.title' THEN 'შეტყობინებები.სათაური'
    WHEN 'notifications.message' THEN 'შეტყობინებები.შეტყობინება'
    WHEN 'notifications.type' THEN 'შეტყობინებები.ტიპი'
    
    -- Reports
    WHEN 'reports.title' THEN 'ანგარიშები.სათაური'
    WHEN 'reports.generate' THEN 'ანგარიშები.გენერირება'
    
    -- Dashboard
    WHEN 'dashboard.title' THEN 'მთავარი.სათაური'
    WHEN 'dashboard.total_employees' THEN 'მთავარი.სულ_თანამშრომლები'
    WHEN 'dashboard.active_employees' THEN 'მთავარი.აქტიური_თანამშრომლები'
    WHEN 'dashboard.on_leave' THEN 'მთავარი.შვებულებაზე'
    WHEN 'dashboard.present_today' THEN 'მთავარი.დღეს_დამსწრენი'
    WHEN 'dashboard.absent_today' THEN 'მთავარი.დღეს_არდამსწრენი'
    WHEN 'dashboard.overview' THEN 'მთავარი.მიმოხილვა'
    WHEN 'dashboard.todays_attendance' THEN 'მთავარი.დღევანდელი_დასწრება'
    WHEN 'dashboard.recruitment_metrics' THEN 'მთავარი.რეკრუტმენტის_მეტრიკები'
    WHEN 'dashboard.employee_growth' THEN 'მთავარი.თანამშრომლების_ზრდა'
    WHEN 'dashboard.vacancy_status' THEN 'მთავარი.ვაკანსიების_სტატუსი'
    
    -- Leave Requests
    WHEN 'leave_requests.title' THEN 'შვებულებები.სათაური'
    WHEN 'leave_requests.start_date' THEN 'შვებულებები.დაწყების_თარიღი'
    WHEN 'leave_requests.end_date' THEN 'შვებულებები.დამთავრების_თარიღი'
    WHEN 'leave_requests.type' THEN 'შვებულებები.ტიპი'
    WHEN 'leave_requests.reason' THEN 'შვებულებები.მიზეზი'
    WHEN 'leave_requests.status' THEN 'შვებულებები.სტატუსი'
    WHEN 'leave_requests.pending' THEN 'შვებულებები.განხილვაში'
    WHEN 'leave_requests.approved' THEN 'შვებულებები.დამტკიცებული'
    WHEN 'leave_requests.rejected' THEN 'შვებულებები.უარყოფილი'
    
    -- Org Structure
    WHEN 'org_structure.title' THEN 'ორგ_სტრუქტურა.სათაური'
    WHEN 'org_structure.departments' THEN 'ორგ_სტრუქტურა.დეპარტამენტები'
    
    -- Settings
    WHEN 'settings.title' THEN 'პარამეტრები.სათაური'
    WHEN 'settings.general' THEN 'პარამეტრები.ზოგადი'
    WHEN 'settings.language' THEN 'პარამეტრები.ენა'
    
    -- System
    WHEN 'system.login' THEN 'სისტემა.შესვლა'
    WHEN 'system.logout' THEN 'სისტემა.გასვლა'
    WHEN 'system.error' THEN 'სისტემა.შეცდომა'
    WHEN 'system.success' THEN 'სისტემა.წარმატება'
    
    -- Deals
    WHEN 'deals.title' THEN 'გარიგებები.სათაური'
    WHEN 'deals.amount' THEN 'გარიგებები.თანხა'
    WHEN 'deals.status' THEN 'გარიგებები.სტატუსი'
    
    -- Vacancies
    WHEN 'vacancies.title' THEN 'ვაკანსიები.სათაური'
    WHEN 'vacancies.position' THEN 'ვაკანსიები.პოზიცია'
    WHEN 'vacancies.status' THEN 'ვაკანსიები.სტატუსი'
    WHEN 'vacancies.open' THEN 'ვაკანსიები.ღია'
    WHEN 'vacancies.closed' THEN 'ვაკანსიები.დახურული'
    
    -- Candidates
    WHEN 'candidates.title' THEN 'კანდიდატები.სათაური'
    WHEN 'candidates.name' THEN 'კანდიდატები.სახელი'
    WHEN 'candidates.status' THEN 'კანდიდატები.სტატუსი'
    
    -- Work Schedules
    WHEN 'schedules.title' THEN 'განრიგი.სათაური'
    
    -- Business Trips
    WHEN 'business_trips.title' THEN 'მივლინებები.სათაური'
    
    -- Vehicle Requests
    WHEN 'vehicle_requests.title' THEN 'ტრანსპორტი.სათაური'
    
    ELSE key
  END
WHERE key_ka IS NULL;