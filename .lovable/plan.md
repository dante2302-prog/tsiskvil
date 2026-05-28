
# Multi-Branch არქიტექტურის დანერგვა

ვირჩევთ **Variant 1-ის გაუმჯობესებულ ვერსიას**: `branch_id` ყველა ბიზნეს-ცხრილზე + RLS-ში გამოყოფა + UI Branch Switcher + ავტომატური ფილაცია trigger-ით. ეს არის სტანდარტული, მასშტაბირებადი მიდგომა (BambooHR, Deel, Rippling იყენებენ ანალოგიურს).

## ფაზა 1 — Foundation (DB)

### 1.1 `branches` ცხრილი
ფილიალის ბაზური ინფორმაცია: სახელი, კოდი, მისამართი, ქალაქი, ტელეფონი, მენეჯერი, ლოგო, საათობრივი სარტყელი, აქტიური სტატუსი, default flag (მთავარი ოფისი).

### 1.2 `user_branch_access` junction table
თანამშრომელი/მომხმარებელი → ფილიალები (many-to-many). ველები: `user_id`, `branch_id`, `is_primary`, `access_level` ('view'/'manage'). ეს იძლევა საშუალებას HR-ი ხელმძღვანელობდეს რამდენიმე ფილიალს.

### 1.3 Security definer helpers
- `get_user_branches(uuid) → uuid[]` — ფილიალები, რომლებზეც წვდომა აქვს
- `get_user_primary_branch(uuid) → uuid` — default ფილიალი insert-ისთვის
- `user_has_branch_access(uuid, uuid) → boolean`
- `is_super_admin(uuid) → boolean` — bypass ყველა ფილიალისთვის

### 1.4 `branch_id` დამატება ბიზნეს-ცხრილებზე
ეტაპობრივად დაემატება ~30+ ცხრილს. პრიორიტეტული ჯგუფი:
- **Core HR**: `employees`, `departments`, `positions`, `job_descriptions`
- **Attendance**: `attendance_records`, `office_locations`, `work_schedules`, `shift_schedules`
- **Leave**: `leave_requests`, `leave_balances`, `public_holidays` (nullable — null = ყველა ფილიალი)
- **Payroll**: `payroll`, `payroll_runs`, `compensation`, `pension_payments`, `budget_plans`, `budget_expenses`
- **Recruitment**: `vacancies`, `candidates`, `job_applications`
- **Other**: `tasks`, `documents`, `business_trips`, `overtime_requests`, `assets`, `announcements`

### 1.5 Default branch backfill migration
- შეიქმნება "მთავარი ოფისი" branch ჩანაწერი
- ყველა არსებული record მიენიჭება მას
- ყველა აქტიური user → `user_branch_access` (primary = main)
- შემდეგ `branch_id` გახდება NOT NULL

### 1.6 Auto-fill trigger
ყველა ცხრილზე `BEFORE INSERT` trigger: თუ `branch_id IS NULL`, ჩაიწერება `get_user_primary_branch(auth.uid())`. დეველოპერ