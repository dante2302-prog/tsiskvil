## მიზანი
ხელმძღვანელისთვის (`department_manager`) ცალკე სამუშაო სივრცის ჩართვა: საკუთარი დეპარტამენტის ხედვა, საშტატო ლიმიტები, გრაფიკების გაწერა, შვებულება/ბიულეტენი — დადასტურების შემდეგ ცვლილების შეზღუდვით.

## მიმდინარე მდგომარეობა
- `HeadcountPlanning` — admin-only.
- `DepartmentManagerDashboard.tsx` — არსებობს, მაგრამ არსად ჩართული.
- `LeaveRequests` — manager-ს უკვე შეუძლია დასტური; **ცვლილების lock დადასტურების შემდეგ არ არსებობს**.
- `WorkSchedules` — `department_manager` როლი არ არის გათვალისწინებული გრაფიკის გაწერის უფლების მქონედ.

## განხორციელება

### 1. Manager Dashboard ხელმისაწვდომი
- App.tsx — დაემატოს route `/manager-dashboard` (`DepartmentManagerDashboard` lazy import).
- AppSidebar.tsx — `department_manager` როლისთვის ცალკე ნავიგაცია: Dashboard, ჩემი დეპარტამენტი, გრაფიკები, შვებულება/ბიულეტენი, Headcount.

### 2. Headcount (საკუთარი დეპარტამენტი)
- ახალი გვერდი `src/pages/ManagerHeadcount.tsx` ან არსებული `HeadcountPlanning`-ის ადაპტაცია: manager-ისთვის ფილტრი `WHERE department = მისი დეპარტამენტი`. აჩვენებს:
  - დაგეგმილი საშტატო ერთეულები
  - ფაქტიური თანამშრომლები
  - ღია ვაკანსიები (job_vacancies)
  - გადახრა / დარჩენილი თავისუფალი შტატი
- წვდომა read-only.

### 3. გრაფიკების გაწერა ხელმძღვანელის მიერ
- `WorkSchedules.tsx` — `canEdit = isHrOrAdmin || userRole === 'department_manager'`.
- Manager-ისთვის ფილტრი: მხოლოდ მისი დეპარტამენტის თანამშრომლები (employees.department = manager's dept).
- მონაცემთა ბაზაში RLS policy `work_schedules`-ზე: manager-ს უფლება INSERT/UPDATE/DELETE მისი დეპარტამენტის employees-ისთვის (security definer `is_department_manager_of(employee_id)`).

### 4. შვებულება/ბიულეტენი — Lock დადასტურების შემდეგ
- `LeaveRequests.tsx`:
  - Edit/Delete ღილაკები გაუქმდეს როცა `request.status === 'approved'` ან `'rejected'` (გარდა Admin-ისა, რომელსაც დარჩება override).
  - Employee Portal — განცხადების ავტორი ვერ წაშლის/ვერ შეცვლის დადასტურების შემდეგ.
- DB დონეზე trigger `prevent_modify_approved_leave`: BEFORE UPDATE/DELETE on `leave_requests` — თუ `OLD.status IN ('approved','rejected')` და user არ არის admin/hr → RAISE EXCEPTION. დადასტურების უფლება უნდა იყოს მხოლოდ status-ის ცვლილებაზე (admin/hr).
- იგივე ლოგიკა ბიულეტენისთვის (იგივე ცხრილი `leave_requests` type='sick').

### 5. დაქვემდებარებულების ხედვა
- Manager Dashboard-ში უკვე არსებული ცხრილს დაემატოს ღილაკები: "გრაფიკის გაწერა", "შვებულების დადასტურება", "დასწრების ისტორია" — როგორც shortcut.

## ფაილები
- **Edit:** `src/App.tsx`, `src/components/AppSidebar.tsx`, `src/pages/WorkSchedules.tsx`, `src/pages/LeaveRequests.tsx`, `src/pages/DepartmentManagerDashboard.tsx` (shortcut ღილაკები)
- **New:** `src/pages/ManagerHeadcount.tsx`
- **Migration:**
  - `is_department_manager_of(employee_id)` security definer
  - RLS policies on `work_schedules` for managers
  - trigger `prevent_modify_approved_leave` on `leave_requests`

## პასუხი მომხმარებლის კითხვაზე
ნაწილობრივ — ხელმძღვანელის Dashboard კოდი არსებობს მაგრამ გათიშულია; Headcount მხოლოდ Admin-ისთვისაა; გრაფიკის გაწერა manager-ისთვის არ არის; შვებულების lock დადასტურების შემდეგ — არ არსებობს. ეს გეგმა სრულად დაამატებს.