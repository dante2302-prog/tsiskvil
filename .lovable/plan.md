## მიზანი

`/reports` (Reports.tsx) ცენტრალურ გვერდზე გამოყენებული თანამედროვე ფერადი დიზაინი (გრადიენტული header-ები, glassmorphism cards, hover ანიმაციები, ფერადი stat კარდები) გადავიტანოთ დანარჩენ რეპორტის გვერდებზე, რომ მთლიანი რეპორტინგ-სექცია ერთიანი და გამორჩეული იყოს.

## დიზაინ-სისტემა (Reports.tsx-დან ამოღებული)

- **Page background**: `bg-gradient-to-br from-background via-background/95 to-primary/5`
- **Hero header**: დიდი გრადიენტული icon box (`from-X via-Y to-Z`), `shadow-xl shadow-COLOR/30`, `bg-clip-text text-transparent` სათაური
- **Stat cards**: `bg-card/80 backdrop-blur-xl`, hover-ზე `-translate-y-2`, კუთხეში glow blur, trend badge (emerald/amber)
- **Section header**: ფერადი icon box + სათაური + აღწერა
- **Content cards**: `CardHeader` ფერადი გრადიენტით, თეთრი ტექსტით; `CardContent` glassmorphism-ით; ArrowRight hover ანიმაციით

თითოეულ გვერდს მიეცემა საკუთარი **ფერთა იდენტობა** (ერთიანი დიზაინ-ენისგან, განსხვავებული გრადიენტი):

| გვერდი | გრადიენტი | Shadow |
|---|---|---|
| FinancialReports | `from-violet-400 via-purple-500 to-fuchsia-500` | `shadow-purple-500/25` |
| OvertimeReports | `from-orange-400 via-amber-500 to-yellow-500` | `shadow-orange-500/25` |
| WorkTimeReport | `from-blue-400 via-indigo-500 to-purple-500` | `shadow-indigo-500/25` |
| IdealAttendanceReport | `from-cyan-400 via-blue-500 to-indigo-500` | `shadow-blue-500/25` |
| ChillOutReport | `from-emerald-400 via-teal-500 to-cyan-500` | `shadow-teal-500/25` |
| LeaveStatistics | `from-pink-400 via-rose-500 to-red-500` | `shadow-rose-500/25` |
| LaborInspectionReport | `from-red-400 via-rose-500 to-orange-500` | `shadow-red-500/25` |
| DocumentReports | `from-blue-400 via-blue-500 to-indigo-500` | `shadow-blue-500/25` |
| SMSReports | `from-green-400 via-emerald-500 to-teal-500` | `shadow-emerald-500/25` |
| AuthorizationReport | `from-slate-500 via-gray-600 to-zinc-700` | `shadow-slate-500/25` |
| AutoLogoutReport | `from-amber-400 via-orange-500 to-red-500` | `shadow-orange-500/25` |
| ReportBuilder | `from-indigo-400 via-purple-500 to-pink-500` | `shadow-indigo-500/25` |

## განსახორციელებელი ნაბიჯები

1. **საერთო კომპონენტის შექმნა** — `src/components/reports/ReportPageHeader.tsx`:
   - Props: `title`, `description`, `icon`, `gradient`, `shadow`, `actions?`
   - იყენებს იმავე hero-style header-ს როგორც Reports.tsx-ში
   - `PageTransition` + page background-ს მოიცავს wrapper-ად (`ReportPageShell`)

2. **საერთო Stat კარდი** — `src/components/reports/ReportStatCard.tsx`:
   - იგივე glassmorphism + hover ეფექტები + trend badge

3. **თითოეული რეპორტ-გვერდის რეფაქტორინგი** (12 გვერდი):
   - `FinancialReports.tsx`, `OvertimeReports.tsx`, `WorkTimeReport.tsx`, `IdealAttendanceReport.tsx`, `ChillOutReport.tsx`, `LeaveStatistics.tsx`, `LaborInspectionReport.tsx`, `DocumentReports.tsx`, `SMSReports.tsx`, `AuthorizationReport.tsx`, `AutoLogoutReport.tsx`, `ReportBuilder.tsx`
   - არსებული header-ი ჩანაცვლდება `ReportPageHeader`-ით
   - არსებული stat კარდები — `ReportStatCard`-ით (სადაც არის)
   - Background შეიცვლება ერთიანზე
   - **ბიზნეს ლოგიკა და მონაცემები არ შეცვლება** — მხოლოდ presentation layer
   - ცხრილების და ჩარტების ფერთა გამა გასწორდება (chart bars-ისთვის შესაბამისი palette)

4. **Dark mode გადამოწმება** — ყველა გრადიენტი და glassmorphism უნდა მუშაობდეს dark mode-შიც (Core memory-ის შესაბამისად)

5. **i18n-ის შენარჩუნება** — არსებული ქართული/ინგლისური ტექსტი არ შეიცვლება

## რა *არ* შეიცვლება

- მონაცემთა fetching ლოგიკა
- Excel/PDF ექსპორტის ფუნქციები
- ფილტრები და ბიზნეს წესები
- რუთები / ნავიგაცია
- RLS / ბექენდ კოდი

## ვერიფიკაცია

- ვიზუალური შემოწმება preview-ში თითოეული რეპორტის გვერდზე
- Dark/Light mode toggle
- Mobile/Desktop responsive გადამოწმება
