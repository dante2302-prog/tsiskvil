import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Rocket, Globe2, Building2, Layers, Handshake } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

type L = { ka: string; en: string };
interface Phase { icon: typeof Rocket; period: L; title: L; status: "done" | "next" | "planned"; groups: { title: L; items: L[] }[] }

const g = (ka: string, en: string, items: [string, string][]) => ({ title: { ka, en }, items: items.map(([ka, en]) => ({ ka, en })) });
const phases: Phase[] = [
  { icon: Layers, status: "done", period: { ka: "2024–2025", en: "2024–2025" }, title: { ka: "ეტაპი 0: v1.0 — საწყისი ბირთვი", en: "Stage 0: v1.0 — Foundation" },
    groups: [g("HR ბირთვი", "Core HR", [["თანამშრომლების ბაზა, დეპარტამენტები, ორგსტრუქტურა", "Employee records, departments, org structure"], ["დასწრება, შვებულებები, ბიულეტენები", "Attendance, leave and sick days"], ["საბაზისო ხელფასი საქართველოს შრომის კოდექსით", "Basic Georgia-compliant payroll"]])] },
  { icon: CheckCircle2, status: "done", period: { ka: "დღეს — მოქმედი", en: "Today — Live" }, title: { ka: "ეტაპი 1: v2.0 — Enterprise პლატფორმა და მობილური აპი", en: "Stage 1: v2.0 — Enterprise platform & mobile app" },
    groups: [
      g("📱 მობილური და დასწრება", "📱 Mobile & attendance", [["Android აპი და PWA თანამშრომლებისთვის", "Android app and PWA for employees"], ["GPS რადიუსი, QR კოდები, ტურნიკეტები", "GPS geofencing, QR codes, turnstiles"], ["ჯგუფური საათები და ზეგანაკვეთურის კონტროლი", "Group hours pools and overtime control"]]),
      g("💰 ხელფასი", "💰 Payroll", [["12 ტიპის ანაზღაურება, ღამის და სადღესასწაულო საათები", "12 payment types, night and holiday hours"], ["pensions.ge და RS.ge ექსპორტი", "pensions.ge and RS.ge exports"]]),
      g("✍️ დოკუმენტები", "✍️ Documents", [["Signify ელექტრონული ხელმოწერა", "Signify e-signature"], ["იურიდიული შაბლონები Word/PDF", "Legal templates in Word/PDF"]]),
      g("🛡️ AI და უსაფრთხოება", "🛡️ AI & security", [["AI HR ასისტენტი", "AI HR assistant"], ["AES-256 დაშიფვრა, Aikido აუდიტი", "AES-256 encryption, Aikido audit"], ["ტესტირებული 5–7.5 ათას თანამშრომელზე", "Load-tested for 5–7.5k employees"]]),
    ] },
  { icon: Handshake, status: "next", period: { ka: "Q1–Q2 2027", en: "Q1–Q2 2027" }, title: { ka: "ეტაპი 2: სტრატეგიული პარტნიორობები და ERP", en: "Stage 2: Strategic partnerships & ERP" },
    groups: [
      g("🏦 ბანკები", "🏦 Banks", [["ხელფასის რეესტრები: BoG, SOLO, TBC", "Payroll files: BoG, SOLO, TBC"], ["კორპორატიული ბარათები და პრივილეგიები", "Corporate cards and perks"]]),
      g("🔗 ERP და SSO", "🔗 ERP & SSO", [["SAP, Oracle HCM, 1C", "SAP, Oracle HCM, 1C"], ["Microsoft, Google, Okta შესვლა", "Microsoft, Google, Okta sign-in"]]),
      g("🎯 რეკრუტინგი", "🎯 Recruiting", [["jobs.ge, hr.ge, LinkedIn", "jobs.ge, hr.ge, LinkedIn"], ["Smart Academy და FindMe", "Smart Academy and FindMe"]]),
      g("🎓 აკადემია", "🎓 Academy", [["ტრენინგები, ტესტები, 360° შეფასება", "Trainings, tests, 360° reviews"]]),
    ] },
  { icon: Globe2, status: "planned", period: { ka: "Q3–Q4 2027", en: "Q3–Q4 2027" }, title: { ka: "ეტაპი 3: ცენტრალური აზია", en: "Stage 3: Central Asia" },
    groups: [
      g("🇺🇿 უზბეკეთი", "🇺🇿 Uzbekistan", [["შრომის კოდექსი, НДФЛ, ИНПС", "Labor code, income tax, INPS"], ["my.mehnat.uz და Soliq.uz", "my.mehnat.uz and Soliq.uz"], ["უზბეკური და რუსული ენა", "Uzbek and Russian languages"]]),
      g("🇰🇬 ყირგიზეთი", "🇰🇬 Kyrgyzstan", [["შრომის კოდექსი, Соцфонд", "Labor code, Social Fund"], ["ყირგიზული და რუსული ენა", "Kyrgyz and Russian languages"]]),
      g("🌐 მრავალქვეყნიანი მართვა", "🌐 Multi-country", [["ჰოლდინგი ერთი პანელიდან", "Holding management from one panel"], ["GEL, USD, UZS, KGS და დროის ზონები", "GEL, USD, UZS, KGS and time zones"]]),
    ] },
  { icon: Building2, status: "planned", period: { ka: "2028+", en: "2028+" }, title: { ka: "ეტაპი 4: გლობალური ბაზრები", en: "Stage 4: Global markets" },
    groups: [
      g("🇰🇿 ყაზახეთი და EMEA", "🇰🇿 Kazakhstan & EMEA", [["Enbek.kz, ЕНПФ, Astana Hub", "Enbek.kz, ENPF, Astana Hub"]]),
      g("🏅 სერტიფიცირება", "🏅 Certification", [["ISO 27001 და SOC 2 Type II", "ISO 27001 and SOC 2 Type II"], ["99.99% SLA", "99.99% SLA"]]),
      g("🌍 დისტანციური გუნდები", "🌍 Remote teams", [["Employer of Record და საერთაშორისო გადახდები", "Employer of Record and international payments"]]),
    ] },
];

const statusLabel = { done: { ka: "დასრულებული", en: "Done" }, next: { ka: "შემდეგი", en: "Next" }, planned: { ka: "დაგეგმილი", en: "Planned" } };

export default function Roadmap() {
  const { language } = useLanguage();
  const t = (l: L) => (language === "ka" ? l.ka : l.en);
  return (
    <div className="mx-auto max-w-5xl space-y-8 p-4 md:p-8">
      <header className="rounded-xl border bg-primary p-8 text-primary-foreground">
        <h1 className="text-3xl font-bold">{t({ ka: "TalentOS — გზა გლობალურ ბაზრამდე", en: "TalentOS — Road to global markets" })}</h1>
        <p className="mt-2 opacity-80">{t({ ka: "v1.0-დან დღემდე და შემდეგ: პარტნიორობები, ცენტრალური აზია და გლობალური ბაზრები.", en: "From v1.0 to today and beyond: partnerships, Central Asia and global markets." })}</p>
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
