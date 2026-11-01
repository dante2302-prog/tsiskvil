export type L = { ka: string; en: string };
export interface Lesson { id: string; title: L; body: L; steps: L[]; link?: string }
export interface Question { q: L; options: L[]; answer: number }
export interface AcademyModule { id: string; audience: L; title: L; summary: L; lessons: Lesson[]; quiz: Question[] }

export const PASS_SCORE = 70;

const l = (ka: string, en: string): L => ({ ka, en });

export const ACADEMY_MODULES: AcademyModule[] = [
  {
    id: "m1-basics", audience: l("ყველა თანამშრომელი", "All employees"),
    title: l("1. TalentOS-ის საფუძვლები", "1. TalentOS basics"),
    summary: l("შესვლა, ნავიგაცია, ძიება და პროფილი.", "Sign-in, navigation, search and profile."),
    lessons: [
      { id: "login", link: "/employee-portal", title: l("შესვლა და პორტალი", "Sign-in and portal"),
        body: l("სისტემაში შედიხართ ელფოსტით და პაროლით. შესვლისთანავე იხსნება თანამშრომლის პორტალი — თქვენი მთავარი გვერდი.", "You sign in with email and password. The employee portal opens first — your home page."),
        steps: [l("შეიყვანეთ ელფოსტა და პაროლი", "Enter email and password"), l("პირველ შესვლაზე შეცვალეთ დროებითი პაროლი", "Change the temporary password on first login"), l("გაეცანით პორტალის ბარათებს", "Review the portal cards")] },
      { id: "nav", title: l("მენიუ და Ctrl+K ძიება", "Menu and Ctrl+K search"),
        body: l("მარცხენა მენიუ დაჯგუფებულია განყოფილებებად. Ctrl+K (ტელეფონზე ძიების ღილაკი) პოულობს ნებისმიერ ფუნქციას სახელით.", "The left menu is grouped into sections. Ctrl+K (search button on mobile) finds any feature by name."),
        steps: [l("დააჭირეთ Ctrl+K", "Press Ctrl+K"), l("ჩაწერეთ მაგ. „შვებულება“", "Type e.g. “leave”"), l("აირჩიეთ შედეგი", "Pick a result")] },
      { id: "profile", link: "/employee-profile", title: l("ჩემი პროფილი", "My profile"),
        body: l("პროფილში ხედავთ პირად მონაცემებს, დოკუმენტებს და შეგიძლიათ ფოტოს შეცვლა.", "Your profile shows personal data, documents and lets you change your photo."),
        steps: [l("გახსენით პროფილი", "Open profile"), l("შეამოწმეთ კონტაქტები", "Check contacts"), l("ატვირთეთ ფოტო", "Upload a photo")] },
    ],
    quiz: [
      { q: l("რომელი კლავიში ხსნის სწრაფ ძიებას?", "Which shortcut opens quick search?"), options: [l("Ctrl+K", "Ctrl+K"), l("Ctrl+P", "Ctrl+P"), l("F5", "F5")], answer: 0 },
      { q: l("რა იხსნება შესვლის შემდეგ?", "What opens after sign-in?"), options: [l("ხელფასები", "Payroll"), l("თანამშრომლის პორტალი", "Employee portal"), l("პარამეტრები", "Settings")], answer: 1 },
      { q: l("ვის შეუძლია თქვენი ფოტოს შეცვლა?", "Who can change your photo?"), options: [l("ნებისმიერს", "Anyone"), l("თქვენ, HR-ს, ადმინს ან თქვენს მენეჯერს", "You, HR, admin or your manager"), l("არავის", "Nobody")], answer: 1 },
    ],
  },
  {
    id: "m2-self-service", audience: l("ყველა თანამშრომელი", "All employees"),
    title: l("2. თვითმომსახურება", "2. Self-service"),
    summary: l("დასწრება, შვებულება, მივლინება და ხარჯები.", "Attendance, leave, trips and expenses."),
    lessons: [
      { id: "attendance", link: "/attendance", title: l("დასწრების აღრიცხვა", "Attendance"),
        body: l("მოსვლა/წასვლა ფიქსირდება ღილაკით, მობილურით (გეოლოკაციით) ან ტურნიკეტით. ოფისის რადიუსს გარეთ შესვლა HR-ს ეცნობება.", "Check-in/out by button, mobile (geolocation) or turnstile. Check-ins outside the office radius alert HR."),
        steps: [l("დააჭირეთ „მოსვლა“", "Press “Check in”"), l("დაუშვით მდებარეობა", "Allow location"), l("სამუშაოს ბოლოს — „წასვლა“", "At the end — “Check out”")] },
      { id: "leave", link: "/leave-requests", title: l("შვებულების მოთხოვნა", "Leave request"),
        body: l("აირჩიეთ ტიპი და თარიღები; სისტემა აჩვენებს დარჩენილ ნაშთს. მოთხოვნას ამტკიცებს მენეჯერი ან HR.", "Pick a type and dates; the remaining balance is shown. A manager or HR approves."),
        steps: [l("ახალი მოთხოვნა", "New request"), l("ტიპი და თარიღები", "Type and dates"), l("გაგზავნა და სტატუსის ნახვა", "Submit and track status")] },
      { id: "trips", link: "/business-trips", title: l("მივლინება და ხარჯები", "Trips and expenses"),
        body: l("მივლინების მოთხოვნაში მიუთითეთ მიმართულება და ბიუჯეტი; ხარჯები იტვირთება ქვითრით და მტკიცდება.", "Trip requests include destination and budget; expenses are uploaded with receipts and approved."),
        steps: [l("შექმენით მოთხოვნა", "Create request"), l("დაამატეთ ქვითრები", "Attach receipts"), l("დაელოდეთ დამტკიცებას", "Await approval")] },
    ],
    quiz: [
      { q: l("რა ხდება ოფისის რადიუსს გარეთ შესვლისას?", "What happens on check-in outside the office radius?"), options: [l("არაფერი", "Nothing"), l("HR იღებს შეტყობინებას", "HR is alerted"), l("ანგარიში იბლოკება", "Account is locked")], answer: 1 },
      { q: l("ვინ ამტკიცებს შვებულებას?", "Who approves leave?"), options: [l("მენეჯერი ან HR", "Manager or HR"), l("თავად თანამშრომელი", "The employee"), l("სისტემა ავტომატურად", "The system automatically")], answer: 0 },
      { q: l("რა სჭირდება ხარჯის ანაზღაურებას?", "What does an expense claim need?"), options: [l("ქვითარი", "A receipt"), l("არაფერი", "Nothing"), l("ხელმოწერა ქაღალდზე", "A paper signature")], answer: 0 },
    ],
  },
  {
    id: "m3-managers", audience: l("მენეჯერები", "Managers"),
    title: l("3. მენეჯერის ინსტრუმენტები", "3. Manager tools"),
    summary: l("დამტკიცებები, გრაფიკები, ამოცანები და შეფასება.", "Approvals, schedules, tasks and reviews."),
    lessons: [
      { id: "approvals", title: l("დამტკიცებები", "Approvals"),
        body: l("მენეჯერი ხედავს მხოლოდ თავისი გუნდის მოთხოვნებს. საკუთარი მოთხოვნის დამტკიცება შეუძლებელია.", "Managers see only their team's requests. Self-approval is blocked."),
        steps: [l("გახსენით შეტყობინება", "Open the notification"), l("გადახედეთ დეტალებს", "Review details"), l("დაამტკიცეთ ან უარყავით კომენტარით", "Approve or reject with a comment")] },
      { id: "schedules", link: "/work-schedules", title: l("სამუშაო გრაფიკები", "Work schedules"),
        body: l("გრაფიკი იქმნება შაბლონით და საჭიროებისას ინდივიდუალური საათებით.", "Schedules use templates plus per-employee custom hours."),
        steps: [l("აირჩიეთ შაბლონი", "Pick a template"), l("მიანიჭეთ თანამშრომლებს", "Assign employees"), l("შეცვალეთ საათები საჭიროებისას", "Adjust hours if needed")] },
      { id: "tasks", link: "/tasks", title: l("ამოცანები და შეფასება", "Tasks and reviews"),
        body: l("Kanban დაფაზე ამოცანები გადაადგილდება სტატუსებს შორის; შეფასებები და მიზნები ინახება თანამშრომლის ისტორიაში.", "Tasks move across Kanban statuses; reviews and goals are stored in employee history."),
        steps: [l("შექმენით ამოცანა", "Create a task"), l("მიანიჭეთ შემსრულებელი", "Assign an owner"), l("ჩაატარეთ შეფასება ციკლის ბოლოს", "Run a review at cycle end")] },
    ],
    quiz: [
      { q: l("შეუძლია მენეჯერს საკუთარი მოთხოვნის დამტკიცება?", "Can a manager approve their own request?"), options: [l("კი", "Yes"), l("არა", "No")], answer: 1 },
      { q: l("ვისი მოთხოვნები ჩანს მენეჯერთან?", "Whose requests does a manager see?"), options: [l("მთელი კომპანიის", "Whole company"), l("მხოლოდ თავისი გუნდის", "Only their team")], answer: 1 },
      { q: l("როგორ იქმნება გრაფიკი?", "How is a schedule built?"), options: [l("შაბლონი + ინდივიდუალური საათები", "Template + custom hours"), l("მხოლოდ ხელით Excel-ში", "Only manually in Excel")], answer: 0 },
    ],
  },
  {
    id: "m4-hr", audience: l("HR გუნდი", "HR team"),
    title: l("4. HR ოპერაციები", "4. HR operations"),
    summary: l("თანამშრომლები, რეკრუტინგი, ონბორდინგი, კონტრაქტები, იმიგრაცია.", "Employees, recruiting, onboarding, contracts, immigration."),
    lessons: [
      { id: "employees", link: "/employees", title: l("თანამშრომლის დამატება", "Adding employees"),
        body: l("ახალი ჩანაწერი ან მასობრივი იმპორტი Excel-იდან. თანამშრომელი იდენტიფიცირდება ანგარიშით, არა ელფოსტით.", "Add one record or bulk import from Excel. Employees are identified by account, not email."),
        steps: [l("„დამატება“ ან „იმპორტი“", "“Add” or “Import”"), l("შეავსეთ დეპარტამენტი და პოზიცია", "Fill department and position"), l("მიანიჭეთ გრაფიკი", "Assign a schedule")] },
      { id: "recruit", link: "/recruitment", title: l("რეკრუტინგი და ონბორდინგი", "Recruiting and onboarding"),
        body: l("ვაკანსია ქვეყნდება საჯარო გვერდზე; კანდიდატის CV-ს AI აფასებს. დაქირავების შემდეგ იწყება ონბორდინგის ჩეკლისტი.", "Vacancies go to the public jobs page; AI scores CVs. After hiring, an onboarding checklist starts."),
        steps: [l("შექმენით ვაკანსია", "Create vacancy"), l("გადახედეთ კანდიდატებს", "Review candidates"), l("გაუშვით ონბორდინგი", "Start onboarding")] },
      { id: "immigration", title: l("კონტრაქტები და იმიგრაცია", "Contracts and immigration"),
        body: l("კონტრაქტი გენერირდება შაბლონით და ხელს აწერენ ელექტრონულად. ბინადრობის მოწმობაზე შეტანა უნდა მოხდეს სამუშაო ნებართვის მიღებიდან 40 დღეში; შეხსენება მოდის 3 დღით ადრე.", "Contracts are generated from templates and e-signed. Residence application is due 40 days after work-permit receipt; reminders come 3 days early."),
        steps: [l("აირჩიეთ შაბლონი", "Pick a template"), l("გაგზავნეთ ხელმოსაწერად", "Send for signature"), l("შეავსეთ იმიგრაციის თარიღები", "Fill immigration dates")] },
    ],
    quiz: [
      { q: l("რამდენ დღეშია ბინადრობაზე შეტანის ვადა?", "Residence application deadline?"), options: [l("10 დღე", "10 days"), l("40 დღე", "40 days"), l("90 დღე", "90 days")], answer: 1 },
      { q: l("როგორ იდენტიფიცირდება თანამშრომელი?", "How is an employee identified?"), options: [l("ელფოსტით", "By email"), l("მომხმარებლის ანგარიშით", "By user account")], answer: 1 },
      { q: l("ვინ აფასებს CV-ს პირველად?", "Who first scores CVs?"), options: [l("AI", "AI"), l("ბუღალტერი", "Accountant")], answer: 0 },
    ],
  },
  {
    id: "m5-payroll", audience: l("ფინანსები", "Finance"),
    title: l("5. ხელფასები და ანგარიშგება", "5. Payroll and reporting"),
    summary: l("დარიცხვა, საპენსიო, RS.ge და ექსპორტი.", "Calculation, pension, RS.ge and exports."),
    lessons: [
      { id: "calc", link: "/payroll", title: l("ხელფასის დარიცხვა", "Payroll calculation"),
        body: l("საპენსიო 2% გამოიქვითება, შემდეგ 20% საშემოსავლო. ბენეფიტების შენატანები ავტომატურად აკლდება.", "Pension 2% is deducted first, then 20% income tax. Benefit contributions are auto-deducted."),
        steps: [l("აირჩიეთ თვე", "Pick the month"), l("შეამოწმეთ დასწრება და ბონუსები", "Check attendance and bonuses"), l("დაამტკიცეთ", "Approve")] },
      { id: "export", title: l("RS.ge და საპენსიო ექსპორტი", "RS.ge and pension export"),
        body: l("დეკლარაციისთვის ფაილი (Excel/CSV) მზადდება სისტემაში და იტვირთება RS.ge-ზე ხელით.", "Declaration files (Excel/CSV) are prepared in the app and uploaded to RS.ge manually."),
        steps: [l("გახსენით ექსპორტი", "Open export"), l("ჩამოტვირთეთ ფაილი", "Download the file"), l("ატვირთეთ RS.ge-ზე", "Upload to RS.ge")] },
    ],
    quiz: [
      { q: l("რა გამოიქვითება პირველად?", "What is deducted first?"), options: [l("საპენსიო 2%", "Pension 2%"), l("საშემოსავლო 20%", "Income tax 20%")], answer: 0 },
      { q: l("როგორ მიდის მონაცემი RS.ge-ზე?", "How does data reach RS.ge?"), options: [l("ფაილის ექსპორტით", "By file export"), l("ავტომატური API-ით", "Automatic API")], answer: 0 },
      { q: l("ვის შეუძლია ხელფასის დამტკიცება?", "Who can approve payroll?"), options: [l("ადმინს და HR მენეჯერს", "Admin and HR manager"), l("ნებისმიერ თანამშრომელს", "Any employee")], answer: 0 },
    ],
  },
  {
    id: "m6-admin", audience: l("ადმინისტრატორები", "Administrators"),
    title: l("6. ადმინისტრირება და უსაფრთხოება", "6. Administration and security"),
    summary: l("როლები, ფილიალები, აუდიტი და ინტეგრაციები.", "Roles, branches, audit and integrations."),
    lessons: [
      { id: "roles", link: "/role-management", title: l("როლები და ფილიალები", "Roles and branches"),
        body: l("ყოველი მომხმარებელი ხედავს მხოლოდ თავისი ფილიალის მონაცემებს; ადმინი და ცენტრალური HR — ყველა ფილიალს. შესაძლებელია საკუთარი როლების შექმნა.", "Users see only their branch data; admin and central HR see all. Custom roles are supported."),
        steps: [l("შექმენით როლი", "Create a role"), l("ჩართეთ ფუნქციები", "Toggle features"), l("მიანიჭეთ მომხმარებელს", "Assign to a user")] },
      { id: "audit", link: "/audit-logs", title: l("აუდიტი და უსაფრთხოება", "Audit and security"),
        body: l("ყველა მნიშვნელოვანი ქმედება იწერება ჟურნალში რისკის დონით. პაროლებს არასდროს ვუზიარებთ ჩატში ან ელფოსტით.", "Every important action is logged with a risk level. Never share passwords in chat or email."),
        steps: [l("გახსენით ჟურნალი", "Open the log"), l("გაფილტრეთ რისკით", "Filter by risk"), l("გამოიკვლიეთ საეჭვო მოვლენა", "Investigate suspicious events")] },
      { id: "integrations", link: "/integrations", title: l("ინტეგრაციები და Enterprise API", "Integrations and Enterprise API"),
        body: l("ERP სისტემები (SAP, Oracle, 1C) უკავშირდება API გასაღებით; გასაღები მხოლოდ ერთხელ ჩანს.", "ERP systems (SAP, Oracle, 1C) connect with an API key shown only once."),
        steps: [l("შექმენით გასაღები", "Create a key"), l("შეინახეთ უსაფრთხოდ", "Store it safely"), l("გააუქმეთ საჭიროებისას", "Revoke when needed")] },
    ],
    quiz: [
      { q: l("ვინ ხედავს ყველა ფილიალს?", "Who sees all branches?"), options: [l("ადმინი და ცენტრალური HR", "Admin and central HR"), l("ყველა", "Everyone")], answer: 0 },
      { q: l("შეიძლება პაროლის ჩატში გაზიარება?", "May passwords be shared in chat?"), options: [l("კი", "Yes"), l("არასდროს", "Never")], answer: 1 },
      { q: l("რამდენჯერ ჩანს API გასაღები?", "How often is an API key shown?"), options: [l("ერთხელ", "Once"), l("ყოველთვის", "Always")], answer: 0 },
    ],
  },
];

export function scoreQuiz(quiz: Question[], answers: number[]): number {
  if (!quiz.length) return 0;
  const correct = quiz.filter((q, i) => answers[i] === q.answer).length;
  return Math.round((correct / quiz.length) * 100);
}
