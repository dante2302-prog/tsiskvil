# დარჩენილი უსაფრთხოების გასწორებები

## რას გავაკეთებთ
1. **კანდიდატების ფაილები (CV და ფოტო):** ატვირთვა/შეცვლა/წაშლა მხოლოდ ადმინს, HR-ს და რეკრუიტერს შეეძლება. ახლა ნებისმიერ შესულ მომხმარებელს შეუძლია ატვირთვა. საჯარო ვაკანსიის ფორმაზე CV-ის ატვირთვა უცვლელად იმუშავებს (ჯერ შევამოწმებ, რა გზით იტვირთება).
2. **ავტომატური (დაგეგმილი) ფუნქციების დაცვა:** ყველა ფუნქცია, რომელიც ტაიმერით ეშვება და ახლა არ ამოწმებს გამომძახებელს, მიიღებს შემოწმებას — ან საიდუმლო გასაღები, ან ადმინის/HR-ის შესვლა. სხვა შემთხვევაში 401.
3. **ადმინის პარამეტრების ცხრილები** (workflows, approval chains, offboarding templates, custom roles, SMS settings): შეცვლა მხოლოდ ადმინს/HR-ს; კითხვა იქ, სადაც ეკრანი ამას საჭიროებს, შენარჩუნდება.
4. **ტესტები და სკანირება:** უსაფრთხოების ტესტების გაშვება, სკანერის ხელახლა გაშვება და ანგარიში — რა გასწორდა, რა დარჩა, რა არის ცრუ განგაში.

## რაც არ შეიცვლება
- საცნობარო ცხრილები (დეპარტამენტები, უნარები, ოფისები) — ყველა თანამშრომელს სჭირდება.
- თანამშრომლის ფოტოს წესები, ფილიალების იზოლაცია.

## Technical details
- Migration: drop/recreate INSERT/UPDATE/DELETE policies on storage.objects for `candidate-resumes`, `candidate-photos` using `has_role(auth.uid(),'admin'|'hr_manager'|'recruiter')`; verify public /jobs upload path first (if anon upload is used, route it via an edge function or keep a constrained anon INSERT on a dedicated prefix).
- Audit `supabase/functions/*` invoked by pg_cron (`select jobname, command from cron.job`); add `CRON_SECRET` header check (pattern from `database-backup`) and update cron jobs via run_sql to send the header.
- Admin tables: replace `USING(true)` write policies with role-checked ones; keep SELECT for authenticated where UI reads it.
- Rollback: migration includes commented reverse statements restoring previous policy definitions.
- Run `supabase--test_edge_functions`, app tests, then `security--run_security_scan`.
