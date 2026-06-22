## მიზანი

შევქმნა ცალკე, გამარტივებული admin გვერდი — **Feature Flags Panel** (`/feature-flags`) — სადაც ადმინს შეუძლია სწრაფად, პროგრამულად ჩართოს/გამორთოს აპის ფუნქციები კომპანიის დონეზე, არსებული `company_features` და `feature_definitions` ცხრილების გამოყენებით.

განსხვავება არსებული `/license-management`-ისგან: ეს იქნება **operator-focused** გვერდი — სწრაფი ძიება, bulk actions, kategoryebis ერთიანი toggle, ფასები/პაკეტები არ ფიგურირებს.

## ფუნქციონალი

1. **ძიების ველი** — feature_key, name_ka, name, category-ით ფილტრაცია realtime
2. **Master switch** — "ყველაფერი ჩართე / გამორთე" ერთი ღილაკით
3. **კატეგორიის-დონის toggle** — თითო კატეგორიის header-ში switch რომელიც ცვლის შიგნით ყველა ფუნქციას
4. **ცალკეული feature toggle** — სტრიქონებში, ფუნქციის key-ისა და კატეგორიის badge-ით
5. **Bulk select + apply** — checkbox-ებით მონიშვნა, შემდეგ "ჩართე მონიშნული" / "გამორთე მონიშნული"
6. **Stats header** — სულ ჩართული / გამორთული / სრული რაოდენობა
7. **წვდომა** — მხოლოდ `admin` როლისთვის (იგივე როგორც LicenseManagement-ში)
8. **Audit** — ყოველი ცვლილება `enabled_by = user.id` ფიქსირდება (უკვე არსებული სქემა)
9. **Sidebar link** — სისტემის სექციაში „ფუნქციების მართვა" Admin Panel-ის გვერდით

## ტექნიკური დეტალები

- **ფაილები:**
  - `src/pages/FeatureFlags.tsx` — ახალი გვერდი
  - `src/App.tsx` — route `/feature-flags` (admin-only, იგივე pattern როგორც `/license-management`)
  - `src/components/AppSidebar.tsx` — ახალი menu item (admin-only)
- **Data:** იყენებს არსებულ `feature_definitions` (წყარო) და `company_features` (toggle state) ცხრილებს; ცვლილებები `upsert` `(company_id, feature_key)` უნიკალურით
- **Company selection:** single-tenant — auto-select პირველი აქტიური `companies` ჩანაწერი (იგივე ლოგიკა რაც `useFeatureAccess` hook-ში)
- **Cache invalidation:** ცვლილების შემდეგ `useFeatureAccess.refreshFeatures()` ავტომატურად აიღებს ახალ state-ს მომდევნო navigation-ზე; დამატებით toast-ით confirmation
- **DB ცვლილებები:** არცერთი — სქემა და RLS უკვე მზადაა
- **Translation:** UI მთლიანად ქართულად (core memory), error მესიჯები masked

## რაც **არ** იცვლება

- `feature_packages` / pricing logic — `/license-management`-ში რჩება უცვლელად
- `useFeatureAccess` hook — იგივე API
- per-user / per-role override (არ მოითხოვა)
- REST endpoint (არ მოითხოვა — ცვლილებები გადის Supabase client-ით, რაც უკვე "პროგრამული" წვდომაა)
