import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Rocket, Globe2, Building2 } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

type L = { ka: string; en: string };
interface Phase { icon: typeof Rocket; period: L; title: L; status: "done" | "next" | "planned"; groups: { title: L; items: L[] }[] }

const phases: Phase[] = [
  { icon: CheckCircle2, status: "done", period: { ka: "დღეს", en: "Today" }, title: { ka: "საფუძველი და უსაფრთხოება", en: "Foundation & security" },
    groups: [{ title: { ka: "მზადაა", en: "Available" }, items: [
      { ka: "სრული HR ბირთვი, ფილიალების იზოლაცია, დოკუმენტბრუნვა", en: "Full core HR, branch isolation, document workflows" },
      { ka: "დასწრება: GPS, QR, ტურნიკეტი, ცვლები, ჯგუფური საათები", en: "Attendance: GPS, QR, turnstiles, shifts, group hours" },
      { ka: "საქართველოს კანონმდებლობაზე მორგებული ხელფასი და RS.ge ექსპორტი", en: "Georgia-compliant payroll and RS.ge export" },
      { ka: "Signify ელექტრონული ხელმოწერა", en: "Signify e-signature" },
      { ka: "AES-256 დაშიფვრა, აუდიტი, 5–7.5 ათას თანამშრომელზე ტესტირებული", en: "AES-256 encryption, audit log, load-tested for 5–7.5k employees" },
    ]}] },
  { icon: Rocket, status: "next", period: { ka: "Q1–Q2 2027", en: "Q1–Q2 2027" }, title: { ka: "ფაზა 1: ახალი ფუნქციები", en: "Phase 1: New features" },
    groups: [{ title: { ka: "ფუნქციები", en: "Features" }, items: [
      { ka: "SAP, Oracle, 1C კონექტორები; Microsoft / Google SSO", en: "SAP, Oracle, 1C connectors; Microsoft / Google SSO" },
      { ka: "ბანკებისთვის ხელფასის რეესტრები (TBC, BoG, SOLO)", en: "Bank payroll files (TBC, BoG, SOLO)" },
      { ka: "Kiosk / Face ID ტერმინალები", en: "Kiosk / Face ID terminals" },
      { ka: "AI HR ასისტენტი v2: დენადობის პროგნოზი, შვებულებების დაგეგმვა", en: "AI HR Copilot v2: turnover prediction, leave planning" },
    ]}] },
  { icon: Globe2, status: "planned", period: { ka: "Q3–Q4 2027", en: "Q3–Q4 2027" }, title: { ka: "ფაზა 2: ცენტრალური აზია", en: "Phase 2: Central Asia" },
    groups: [
      { title: { ka: "🇺🇿 უზბეკეთი", en: "🇺🇿 Uzbekistan" }, items: [
        { ka: "შრომის კოდექსი, НДФЛ, სოციალური გადასახადი, ИНПС", en: "Labor code, personal income tax, social tax, INPS pensions" },
        { ka: "my.mehnat.uz და Soliq.uz ანგარიშგება", en: "my.mehnat.uz and Soliq.uz reporting" },
        { ka: "უზბეკური (ლათინური/კირილიცა) და რუსული ენა", en: "Uzbek (Latin/Cyrillic) and Russian languages" },
      ]},
      { title: { ka: "🇰🇬 ყირგიზეთი", en: "🇰🇬 Kyrgyzstan" }, items: [
        { ka: "შრომის კოდექსი, Соцфонд, საშემოსავლო გადასახადი", en: "Labor code, Social Fund, income tax" },
        { ka: "ყირგიზული და რუსული ენა", en: "Kyrgyz and Russian languages" },
      ]},
      { title: { ka: "მრავალქვეყნიანი მართვა", en: "Multi-country" }, items: [
        { ka: "ერთი პანელიდან რამდენიმე ქვეყნის ოფისები", en: "Several countries' offices from one panel" },
        { ka: "მულტივალუტა (GEL, UZS, KGS, USD) და დროის ზონები", en: "Multi-currency (GEL, UZS, KGS, USD) and time zones" },
      ]},
    ] },
  { icon: Building2, status: "planned", period: { ka: "2028", en: "2028" }, title: { ka: "ფაზა 3: მასშტაბირება", en: "Phase 3: Scale" },
    groups: [{ title: { ka: "გეგმა", en: "Plan" }, items: [
      { ka: "🇰🇿 ყაზახეთი: Enbek.kz, ЕНПФ ინტეგრაციები", en: "🇰🇿 Kazakhstan: Enbek.kz, ENPF integrations" },
      { ka: "OKR/KPI და 360° შეფასება", en: "OKR/KPI and 360° reviews" },
      { ka: "კორპორატიული აკადემია და სერტიფიცირება", en: "Corporate academy and certification" },
    ]}] },
];

const statusLabel = { done: { ka: "დასრულებული", en: "Done" }, next: { ka: "შემდეგი", en: "Next" }, planned: { ka: "დაგეგმილი", en: "Planned" } };

export default function Roadmap() {
  const { language } = useLanguage();
  const t = (l: L) => (language === "ka" ? l.ka : l.en);
  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 md:p-8">
      <header className="rounded-xl border bg-primary p-8 text-primary-foreground">
        <h1 className="text-3xl font-bold">{t({ ka: "TalentOS — განვითარების გეგმა", en: "TalentOS — Product roadmap" })}</h1>
        <p className="mt-2 opacity-80">{t({ ka: "ახალი ფუნქციები და რეგიონული გაფართოება: უზბეკეთი, ყირგიზეთი, ყაზახეთი.", en: "New features and regional expansion: Uzbekistan, Kyrgyzstan, Kazakhstan." })}</p>
      </header>
      <ol className="relative space-y-6 border-l-2 border-border pl-6">
        {phases.map((p, i) => (
          <li key={i} className="relative">
            <span className={`absolute -left-[37px] flex h-8 w-8 items-center justify-center rounded-full border-2 bg-background ${p.status === "done" ? "border-primary text-primary" : p.status === "next" ? "border-accent-foreground text-accent-foreground" : "border-muted-foreground text-muted-foreground"}`}>
              <p.icon className="h-4 w-4" />
            </span>
            <Card>
              <CardContent className="space-y-4 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={p.status === "done" ? "default" : p.status === "next" ? "secondary" : "outline"}>{t(statusLabel[p.status])}</Badge>
                  <span className="text-sm text-muted-foreground">{t(p.period)}</span>
                </div>
                <h2 className="text-xl font-semibold">{t(p.title)}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {p.groups.map((g, j) => (
                    <div key={j}>
                      {p.groups.length > 1 && <h3 className="mb-2 font-medium">{t(g.title)}</h3>}
                      <ul className="space-y-1.5 text-sm text-muted-foreground">
                        {g.items.map((it, k) => <li key={k} className="flex gap-2"><span className="text-primary">•</span>{t(it)}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
    </div>
  );
}
