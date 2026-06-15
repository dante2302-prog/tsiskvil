# AI DPO ასისტენტი 🛡️🤖

ხელოვნური ინტელექტის მიერ მართული Data Protection Officer, რომელიც ავტომატურად ასრულებს ყველა GDPR/საქართველოს პერსონალურ მონაცემთა დაცვის სამსახურის (პმდს) მოვალეობას.

---

## 🎯 რას გააკეთებს AI DPO

### 1. ავტომატური DSR (Data Subject Request) დამუშავება
თანამშრომელი ითხოვს თავის მონაცემებს → AI DPO:
- ამოიცნობს მოთხოვნის ტიპს (წვდომა / წაშლა / გადატანა / შესწორება)
- აგროვებს ყველა მონაცემს ყველა ცხრილიდან (`employees`, `attendance`, `payroll`, `leave_requests`, etc.)
- ქმნის PDF/JSON ექსპორტს
- აგზავნის ელ-ფოსტით ან ჩამოტვირთვის ლინკით
- ლოგავს `dsr_requests` ცხრილში

### 2. DPIA (Data Protection Impact Assessment) ავტო-გენერაცია
ახალი ფიჩერის დამატებისას:
- AI აანალიზებს რა მონაცემებს ეხება
- აფასებს რისკის დონეს (Low/Medium/High)
- ქმნის DPIA დოკუმენტს `dpia_assessments`-ში
- გვაძლევს რეკომენდაციებს

### 3. ROPA (Record of Processing Activities) ავტომატური განახლება
- სკანირებს `processing_activities` ცხრილს
- AI ავტომატურად აღწერს რომელი მონაცემები იხდილება, რა მიზნით, რა საფუძვლით
- ქართულ-ინგლისურად აგენერირებს რეპორტს პმდს-სთვის

### 4. Data Breach Detection & Notification
- მონიტორინგი: `login_attempts`, `security_events`, `audit_logs`
- ანომალიის შემთხვევაში: AI აფასებს მნიშვნელობას
- 72 საათში ავტომატური შეტყობინება Admin/HR-ს + დრაფტი პმდს-სთვის
- `data_breaches` ცხრილის ავტო-შევსება

### 5. თანხმობების მართვა (Consent Management)
- ახალი თანამშრომლის ონბორდინგზე — AI აგენერირებს თანხმობის ფორმას
- აკონტროლებს ვადებს `user_consents`-ში
- ვადის გასვლისას — ავტო-შეხსენება

### 6. Retention Policy Enforcement
- სკანირებს `data_retention_policies`
- ვადაგასული მონაცემები — AI გადაწყვეტს რა გასაკეთებელია (წაშლა / არქივი / ანონიმიზაცია)
- ავტო-ანონიმიზაცია წაშლილი თანამშრომლების მონაცემებზე

### 7. DPO ჩატი (24/7 კონსულტანტი)
თანამშრომელი/HR სვამს კითხვას:
- *"შემიძლია თუ არა თანამშრომლის სამედიცინო ცნობის გაცემა?"*
- *"რა მონაცემები მაქვს კომპანიის შესახებ?"*
- *"როგორ წავშალო ჩემი მონაცემები?"*

AI პასუხობს ქართულად, კონტექსტში (იცის თქვენი კომპანიის პოლიტიკები).

### 8. Compliance Audit რეპორტი
ერთი ღილაკის დაჭერით:
- სრული GDPR + საქართველოს კანონის compliance რეპორტი
- რა გვაკლია → action items
- ექსპორტი PDF/Word

---

## 🏗️ ტექნიკური სტრუქტურა

### Backend (Edge Functions):
| Function | მოვალეობა |
|----------|-----------|
| `ai-dpo-chat` | ჩატი (Gemini 3 Flash + RAG ცხრილებზე) |
| `ai-dpo-process-dsr` | DSR მოთხოვნის ავტო-დამუშავება |
| `ai-dpo-generate-dpia` | DPIA დოკუმენტის გენერაცია |
| `ai-dpo-breach-monitor` | pg_cron ყოველ საათში |
| `ai-dpo-retention-enforcer` | pg_cron ყოველდღე |
| `ai-dpo-compliance-audit` | ერთჯერადი სრული შემოწმება |

ყველა — **Lovable AI Gateway** (Gemini 3 Flash), API key არ სჭირდება.

### Frontend (`/ai-dpo`):
- 💬 **ჩატის ფანჯარა** — DPO კონსულტანტი
- 📊 **Compliance Dashboard** — Real-time compliance score (0-100%)
- 📋 **DSR Inbox** — შემოსული მოთხოვნები + AI status
- ⚠️ **Breach Alerts** — ანომალიების ფიდი
- 📄 **Auto-generated Reports** — DPIA, ROPA, Audit reports list
- 🔄 **Retention Queue** — ვადაგასული მონაცემები

### Database (გვაქვს უკვე ყველაფერი! ✅):
- `dsr_requests`, `data_breaches`, `dpia_assessments`, `dpo_activities`
- `processing_activities`, `user_consents`, `data_retention_policies`
- მხოლოდ ერთი ახალი ცხრილი დასჭირდება: `ai_dpo_conversations`

### Permissions:
- მხოლოდ **Admin** + **HR** ხედავს AI DPO პანელს
- ჩვეულებრივი თანამშრომელი — მხოლოდ "ჩემი მონაცემები" ღილაკი (DSR გასაგზავნად)

---

## 💰 ფასი/რესურსი

- **Lovable AI credits**: ~50-150 მოთხოვნა/თვეში (Gemini 3 Flash იაფია)
- დამატებითი secret-ები: **არ სჭირდება**
- ახალი ცხრილი: **1** (`ai_dpo_conversations`)

---

## 📋 იმპლემენტაციის ეტაპები

### Phase 1 — Core (პირველ რიგში):
1. `ai-dpo-chat` edge function + UI ჩატი
2. `/ai-dpo` მთავარი გვერდი (Admin/HR-სთვის)
3. Compliance Dashboard (score + checklist)

### Phase 2 — Automation:
4. `ai-dpo-process-dsr` (DSR ავტო-დამუშავება)
5. "ჩემი მონაცემები" ღილაკი თანამშრომლის პროფილზე
6. Breach monitor (pg_cron)

### Phase 3 — Documents:
7. DPIA გენერატორი
8. ROPA გენერატორი
9. Compliance audit PDF/Word ექსპორტი

### Phase 4 — Enforcement:
10. Retention policy enforcer (pg_cron)
11. Consent expiry reminders

---

## ❓ შეკითხვები შენთვის

1. **სრულად ავტონომიური?** ანუ AI თვითონ წაშლის/გადაარქმევს მონაცემებს, თუ ყოველთვის უნდა იყოს Admin-ის approval?
2. **დაიწყოს Phase 1-ით** თუ ერთიანად ყველაფერი (4 ფაზა) ჩავაგდო?
3. **ენა**: მხოლოდ ქართულად ვუპასუხო თუ ქართული + ინგლისური?
