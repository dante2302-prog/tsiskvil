import { Link } from "react-router-dom";
import { ArrowRight, CalendarCheck, Wallet, ListChecks, Sparkles, ShieldCheck, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import featureTeam from "@/assets/feature-team.jpg";
import featureAnalytics from "@/assets/feature-analytics.jpg";
import featureAi from "@/assets/feature-ai.jpg";
import featureSecurity from "@/assets/feature-security.jpg";
import dashboardBg from "@/assets/hr-dashboard-bg.jpg";
import heroOffice from "@/assets/hero-office.jpg";

type L = { ka: string; en: string };
const modules: { icon: typeof Wallet; img: string; tag: L; title: L; desc: L; value: L }[] = [
  { icon: Wallet, img: dashboardBg, tag: { ka: "ძირითადი ფუნქციები", en: "Core features" }, title: { ka: "ხელფასები", en: "Payroll" }, desc: { ka: "ავტომატური ყოველთვიური დათვლა საქართველოს კანონმდებლობით: საშემოსავლო, საპენსიო, ბონუსები და დაქვითვები.", en: "Automatic monthly payroll under Georgian law: income tax, pension, bonuses and deductions." }, value: { ka: "დამტკიცების გარეშე გადახდა შეუძლებელია — ყველა ცვლილება აუდიტშია.", en: "No payment without approval — every change is audited." } },
  { icon: CalendarCheck, img: featureTeam, tag: { ka: "აღრიცხვა", en: "Attendance" }, title: { ka: "დასწრება და გრაფიკები", en: "Attendance & schedules" }, desc: { ka: "მობილური მოსვლა გეოლოკაციით, ტურნიკეტები, ცვლები და ზეგანაკვეთური საათები ერთ სივრცეში.", en: "Mobile check‑in with geofencing, turnstiles, shifts and overtime in one place." }, value: { ka: "რეალური სამუშაო დრო — ზუსტი ანგარიშები.", en: "Real working time — accurate reports." } },
  { icon: ListChecks, img: heroOffice, tag: { ka: "მოთხოვნები", en: "Requests" }, title: { ka: "შვებულება, მივლინება, ხარჯები", en: "Leave, trips, expenses" }, desc: { ka: "განაცხადები და დამტკიცების ჯაჭვები მენეჯერისა და HR-ისთვის, შეტყობინებებით.", en: "Requests and approval chains for managers and HR, with notifications." }, value: { ka: "საკუთარი განაცხადის დამტკიცება დაბლოკილია.", en: "Self‑approval is blocked by design." } },
  { icon: BarChart3, img: featureAnalytics, tag: { ka: "ანალიტიკა", en: "Analytics" }, title: { ka: "HR ანალიტიკა", en: "HR analytics" }, desc: { ka: "დენადობა, ხარჯები, დასწრება და ჩართულობა — ვიზუალური დაფებითა და ანგარიშების კონსტრუქტორით.", en: "Turnover, costs, attendance and engagement — dashboards and a report builder." }, value: { ka: "გადაწყვეტილებები მონაცემებზე დაყრდნობით.", en: "Decisions grounded in data." } },
  { icon: Sparkles, img: featureAi, tag: { ka: "ხელოვნური ინტელექტი", en: "AI" }, title: { ka: "AI ასისტენტი", en: "AI assistant" }, desc: { ka: "დოკუმენტების გენერაცია, CV ანალიზი და ჭკვიანი შეხსენებები.", en: "Document generation, CV analysis and smart reminders." }, value: { ka: "რუტინა ავტომატურად, კონტროლი თქვენთან.", en: "Routine automated, control stays with you." } },
  { icon: ShieldCheck, img: featureSecurity, tag: { ka: "უსაფრთხოება", en: "Security" }, title: { ka: "მონაცემთა დაცვა", en: "Data protection" }, desc: { ka: "დაშიფრული მგრძნობიარე ველები, როლებზე დაფუძნებული წვდომა და სრული აუდიტი.", en: "Encrypted sensitive fields, role‑based access and full audit trail." }, value: { ka: "ISO 27001 და GDPR პრინციპებზე აგებული.", en: "Built on ISO 27001 and GDPR principles." } },
];

export default function Services() {
  const { language } = useLanguage();
  const t = (l: L) => (language === "ka" ? l.ka : l.en);
  return (
    <div className="dark min-h-screen bg-background text-foreground" style={{ background: "var(--gradient-hero)" }}>
      <header className="container mx-auto px-6 pt-20 pb-16 max-w-5xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/40 px-4 py-1.5 text-sm text-muted-foreground backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-accent" /> TalentOS
        </span>
        <h1 className="mt-6 font-display text-4xl md:text-6xl font-bold leading-tight">
          {t({ ka: "ერთი სისტემა მთელი გუნდისთვის", en: "One system for your whole team" })}
        </h1>
        <p className="mt-5 text-lg text-muted-foreground max-w-2xl mx-auto">
          {t({ ka: "ხელფასები, დასწრება, მოთხოვნები და ანალიტიკა — მარტივად და უსაფრთხოდ.", en: "Payroll, attendance, requests and analytics — simple and secure." })}
        </p>
      </header>

      <main className="container mx-auto px-6 pb-24 max-w-6xl space-y-10">
        {modules.map((m, i) => (
          <section key={i} className="grid md:grid-cols-2 gap-10 items-center rounded-3xl border border-border bg-card/40 p-6 md:p-10 backdrop-blur-xl">
            <div className={`relative ${i % 2 ? "md:order-2" : ""}`}>
              <div className="absolute -inset-6 rounded-[2rem] opacity-40 blur-3xl" style={{ background: "var(--gradient-primary)" }} />
              <img src={m.img} alt={t(m.title)} loading="lazy" width={800} height={520}
                className="relative w-full aspect-[16/10] object-cover rounded-2xl border border-border shadow-2xl" />
            </div>
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-accent">
                <span className="h-2 w-2 rounded-full bg-accent" />{t(m.tag)}
              </p>
              <h2 className="mt-3 flex items-center gap-3 font-display text-3xl md:text-4xl font-bold">
                <m.icon className="h-8 w-8 text-primary" />{t(m.title)}
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed">{t(m.desc)}</p>
              <div className="mt-6 border-t border-border pt-5 text-foreground font-medium">{t(m.value)}</div>
            </div>
          </section>
        ))}
        <div className="text-center pt-6">
          <Button asChild size="lg" className="rounded-full px-8">
            <Link to="/get-quote">{t({ ka: "მოითხოვეთ შეთავაზება", en: "Request a quote" })} <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
