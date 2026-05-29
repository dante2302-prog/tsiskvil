
# 🏆 გემიფიკაციის უმაღლეს დონეზე დახვეწა

ამჟამინდელი მდგომარეობის აუდიტმა გამოავლინა, რომ **მონაცემთა ბაზის სქემა და UI ძლიერია**, მაგრამ სისტემა **იზოლირებულია** — ქულები თითქმის არსად ერიცხება, ბალანსი არასწორად ითვლება, და გვერდი sidebar-შიც კი არ ჩანს. გეგმა აგებულია 4 ეტაპად — კრიტიკული ბაგებიდან AI-ვით ჭკვიან ფიჩერებამდე.

---

## 🔴 ეტაპი 1: კრიტიკული ბაგების გასწორება (საფუძველი)

ამის გარეშე სისტემა არ მუშაობს სწორად.

1. **ბალანსის დეკრემენტი ჯილდოს გამოსყიდვაზე** — ამჟამად `reward_redemptions`-ში ჩანაწერი ემატება, მაგრამ `employee_points.current_points` არ მცირდება. გადავიტანთ ლოგიკას DB ფუნქციაში (`redeem_reward` SECURITY DEFINER), რომელიც ერთ ტრანზაქციაში:
   - შეამოწმებს საკმარის ბალანსს
   - შექმნის redemption-ს
   - ჩაწერს უარყოფით `point_transactions`-ს
   - განაახლებს `employee_points`-ს
2. **Sidebar-ში დამატება** — `/recognition` დაემატება ნავიგაციაში „თანამშრომელი" სექციაში 🏆 ხატულით.
3. **Legacy სვეტების მოცილება** — `employee_points`-ის ძველი `points_available`, `points_awarded`, `points_received` სვეტები წაიშლება (migration), რომ აღარ იყოს ორმაგი ჭეშმარიტება.
4. **Level ავტო-გადათვლა** — DB trigger, რომელიც `total_earned`-ის შეცვლისას ავტომატურად ანახლებს `level`-ს (1000 ქულა = 1 დონე).

---

## 🟠 ეტაპი 2: ავტომატური ქულების დარიცხვა (ცოცხალი ეკოსისტემა)

ქულები უნდა ერიცხებოდეს **ყველგან**, სადაც თანამშრომელი ღირებულს აკეთებს. ვქმნით ცენტრალურ DB ფუნქციას `award_points(user_id, amount, reason_type, reference_id, description)` და trigger-ებს:

| მოვლენა | ქულა | წყარო |
|---------|------|-------|
| სრულყოფილი დასწრება (თვეში) | 50 | pg_cron ყოველი თვის 1 რიცხვში (ავტო) |
| სასწავლო კურსის დასრულება | 100 | trigger `trainings` ცხრილზე |
| შეფასების მაღალი ქულა (>4.5) | 75 | trigger `performance_reviews`-ზე |
| OKR/მიზნის მიღწევა | 150 | trigger `goals`/`okrs`-ზე |
| Onboarding-ის დასრულება | 200 | trigger checklist-ის 100%-ზე |
| Task-ის დროულად შესრულება | 10 | trigger `tasks` `done` სტატუსზე |
| Peer recognition მიღება | 25 | trigger `recognitions` insert-ზე |
| სამშობიარო/იუბილე | 100 | pg_cron `hire_date`-ით |
| ჩელენჯში გამარჯვება | challenge.points_reward | manual trigger ფინიშზე |

**Cron**: `calculate-attendance-points` დაიგეგმება ყოველთვის 1-ში 03:00-ზე `pg_cron`-ით.

---

## 🟡 ეტაპი 3: ბეჯების და ჩელენჯების სრული ლოგიკა

### ბეჯები (ავტომატური მინიჭება)
DB ფუნქცია `check_and_award_badges(user_id)` რომელიც გამოიძახება `award_points`-დან:
- კითხულობს `badges.criteria_type` და `criteria_value`-ს
- ადარებს მომხმარებლის სტატისტიკას (total_earned, perfect_months, trainings_completed, recognitions_received, years_of_service)
- აძლევს ბეჯს თუ კრიტერიუმი დაკმაყოფილდა (idempotent — `ON CONFLICT DO NOTHING`)

დავამატებთ **20+ ახალ ბეჯს** კატეგორიების მიხედვით:
- 🌅 Early Bird (5/10/50 ადრე მოსვლა)
- 📚 Knowledge Seeker (3/10/25 კურსი)
- 💎 Top Performer (1/3/5 თვის ლიდერი)
- 🤝 Team Spirit (10/50/100 recognition გაცემული)
- 🎯 Goal Crusher (5/15/30 OKR)
- 🔥 Streak Master (30/90/180 დღე ზედიზედ აქტიური)
- Bronze/Silver/Gold/Platinum დონეები

### ჩელენჯები (რეალური პროგრესი)
- ფიქსირდება hardcoded 30% — გადაითვლება `challenge_participants.current_progress`-დან რეალური მონაცემებით
- UI: „შემოგვიერთდი" ღილაკი, პროგრესის bar, ლიდერი მონაწილეები
- ფინიშზე — ავტომატური ქულის დარიცხვა ტოპ-N-ისთვის
- ადმინი ქმნის ჩელენჯს (მაგ. „სექტემბერში 100 task-ი", „გუნდის OKR")

---

## 🚀 ეტაპი 4: ადმინ პანელი + AI-ჭკვიანი ფიჩერები

### ადმინ პანელი (`/admin/gamification`)
HR/Admin-ისთვის სრული მართვა:
- **Rewards**: ჯილდოების კატალოგი (CRUD), ფასი, მარაგი
- **Redemptions queue**: მიმდინარე მოთხოვნები → approve/deliver/reject
- **Badges manager**: ბეჯების შექმნა, კრიტერიუმები
- **Challenges manager**: ჩელენჯების შექმნა და მონიტორინგი
- **Manual adjustment**: ქულის ხელით დამატება/აღება (audit log-ით)
- **Analytics**: engagement მეტრიკები, ტოპ თანამშრომლები, redemption rate

### AI-Powered ფიჩერები (Lovable AI Gateway)
1. **AI Recognition Suggestions** — როცა მენეჯერი ხედავს თანამშრომლის ღირებულ მოქმედებას, AI იძლევა მზა teqstis რეკომენდაციას recognition-ისთვის
2. **Smart Reward Recommendations** — AI ანალიზებს თანამშრომლის preferences-ს (წინა redemption-ები) და ურჩევს შესაფერის ჯილდოს
3. **Engagement Insights** — AI HR-ისთვის: „გია ბოლო 2 თვეა არ მიუღია recognition — risk of disengagement"
4. **Personalized Challenges** — AI ქმნის თანამშრომელზე მორგებულ ჩელენჯებს მისი როლისა და ისტორიის მიხედვით

### დამატებითი UX გაუმჯობესება
- **Toast/Confetti** ქულის მიღებაზე (real-time `postgres_changes` სუბსკრიფცია)
- **Profile widget** dashboard-ზე: მცირე ბარათი ქულებით, level-ით, შემდეგი ბეჯით
- **Push notification** ბეჯის მიღებაზე, leaderboard-ზე ასვლაზე
- **Department leaderboard** — დეპარტამენტებს შორის შეჯიბრი
- **Monthly recap email** — „თქვენ ამ თვეში 240 ქულა აიღეთ, 3 ბეჯი, #4 ლიდერბორდზე"

---

## 📋 ტექნიკური დეტალები

**ახალი migration-ები:**
1. Legacy სვეტების წაშლა + `redeem_reward`, `award_points`, `check_and_award_badges` ფუნქციები + level trigger
2. 20+ ახალი ბეჯის seed data
3. Trigger-ები: `trainings`, `performance_reviews`, `goals`, `tasks`, `recognitions`, `onboarding_checklists` ცხრილებზე
4. pg_cron: ყოველთვიური attendance + იუბილე check
5. ადმინ rewards/redemptions queue-სთვის RLS დაზუსტება

**ახალი ფაილები (Frontend):**
- `src/pages/admin/GamificationAdmin.tsx` — ადმინ პანელი (tabs: Rewards, Redemptions, Badges, Challenges, Analytics)
- `src/components/gamification/PointsWidget.tsx` — dashboard widget
- `src/components/gamification/PointsToast.tsx` — confetti + toast real-time
- `src/hooks/useGamification.ts` — central hook (`usePoints`, `useBadges`, `useChallenges`)

**ახალი Edge Functions:**
- `award-anniversary-points` (pg_cron გამოძახებული)
- `ai-recognition-suggestion` (Lovable AI)
- `ai-reward-recommendation` (Lovable AI)
- `gamification-insights` (Lovable AI HR-ისთვის)

**Sidebar update:** `AppSidebar.tsx` — `/recognition` დაემატება „თანამშრომელი" სექციაში, `/admin/gamification` — „ადმინისტრირება" სექციაში.

---

## ⏱️ მოცულობა

დიდი მოცულობის სამუშაოა (~15-20 ფაილი + 5 migration). შემოთავაზებული მიდგომა: **ეტაპობრივი implementation** — დავიწყოთ ეტაპი 1-ით (კრიტიკული ბაგები + sidebar), დავრწმუნდეთ რომ მუშაობს, შემდეგ გადავიდეთ ეტაპი 2-ზე.

---

## ❓ კითხვები დასაზუსტებლად

1. **მუშაობის თანმიმდევრობა**: ყველა 4 ეტაპი ერთად (დიდი commit), თუ ეტაპობრივად — ეტაპი 1 ახლა, შემდეგ მოვინიშნოთ?
2. **AI ფიჩერები**: გვინდა მე-4 ეტაპში თუ ცალკე ვისაუბროთ მერე?
3. **ქულის ოდენობები** ცხრილში (50/100/75/150...) — მისაღებია თუ შევცვალოთ?
4. **Cron**: ვააქტიუროთ `pg_cron` (თუ ჯერ არ არის ჩართული) ავტომატური დარიცხვებისთვის?
