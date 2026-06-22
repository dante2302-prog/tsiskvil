## პრობლემა
დასწრების ჩანაწერი იღებს `branch_id`-ს თანამშრომლის პროფილიდან. თუ თანამშრომელს ფილიალი მინიჭებული არ აქვს, `branch_id` რჩება NULL-ად — ე.ი. ფილიალურ ანგარიშებში/სტატისტიკაში ვერ ჩანს.

## გადაწყვეტა — DB Trigger (ერთიანი fallback)

ერთი ცენტრალური წერტილი ყველა შესვლის (mobile, portal, manual, turnstile) დასაფარად.

### Migration
`public.attendance` ცხრილზე **BEFORE INSERT OR UPDATE** trigger `attendance_assign_random_branch`:

1. თუ `NEW.branch_id IS NULL`:
   - ჯერ ცადოს თანამშრომლის `branch_id` წამოღება `employees.branch_id`-დან;
   - თუ ისიც NULL-ია — შემთხვევით აარჩიოს ერთ-ერთი **აქტიური** ფილიალი (`branches WHERE is_active = true ORDER BY random() LIMIT 1`) და მიანიჭოს `NEW.branch_id`.
2. დაბრუნდეს `NEW`.

ფუნქცია იქმნება როგორც `SECURITY DEFINER` `SET search_path = public`, რათა trigger-მა შეძლოს `branches`-ის წაკითხვა RLS-ის გვერდის ავლით.

### UI
ცვლილება არ ჭირდება — Mobile/Portal/Attendance გვერდები იგივე insert-ს გააკეთებენ. Trigger ავტომატურად შეავსებს `branch_id`-ს.

### დამატებითი — ფილიალის ნახვა employee-ის რედაქტირებაში
ამჟამად ფილიალის ველი ჩანს მხოლოდ `hasMultipleBranches || canViewAllBranches`. ეს დარჩება როგორც არის — ცვლილებას არ ვაკეთებთ ამ ეტაპზე.

## ფაილები
- **Migration:** `attendance_assign_random_branch()` function + trigger on `public.attendance`

## შენიშვნა
თუ სისტემაში ფილიალები არ არსებობს, `branch_id` დარჩება NULL — ეს არ არის შეცდომა (fallback უსაფრთხოა).