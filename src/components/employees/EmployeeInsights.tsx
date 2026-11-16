import { useMemo } from "react";
import { Users, UserCheck, UserPlus, Building2 } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface Props {
  employees: { status: string; hire_date: string | null; gender: string | null; department: string | null }[];
}

const isFemale = (g: string | null) => !!g && ["female", "მდედრობითი"].includes(g);
const isMale = (g: string | null) => !!g && ["male", "მამრობითი"].includes(g);

export function EmployeeInsights({ employees }: Props) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const s = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((e) => e.status === "active").length;
    const cutoff = Date.now() - 90 * 864e5;
    const recent = employees.filter((e) => e.hire_date && new Date(e.hire_date).getTime() >= cutoff).length;
    const female = employees.filter((e) => isFemale(e.gender)).length;
    const male = employees.filter((e) => isMale(e.gender)).length;
    const map = new Map<string, number>();
    employees.forEach((e) => { if (e.department) map.set(e.department, (map.get(e.department) || 0) + 1); });
    const depts = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    return { total, active, recent, female, male, depts, deptCount: map.size };
  }, [employees]);

  const pct = (n: number) => (s.total ? Math.round((n / s.total) * 100) : 0);
  const kpis = [
    { icon: Users, label: ka ? "სულ" : "Total", value: s.total, hint: ka ? "ჩატვირთული ჩანაწერი" : "loaded records", bar: 100 },
    { icon: UserCheck, label: ka ? "აქტიური" : "Active", value: s.active, hint: `${pct(s.active)}%`, bar: pct(s.active) },
    { icon: UserPlus, label: ka ? "ახალი (90 დღე)" : "New (90 days)", value: s.recent, hint: `${pct(s.recent)}%`, bar: pct(s.recent) },
    { icon: Building2, label: ka ? "დეპარტამენტი" : "Departments", value: s.deptCount, hint: ka ? "აქტიური გუნდი" : "teams", bar: 100 },
  ];

  if (!s.total) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="grid grid-cols-2 gap-4 lg:col-span-2">
        {kpis.map(({ icon: Icon, label, value, hint, bar }) => (
          <div key={label} className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums text-foreground">{value}</span>
              <span className="text-xs text-muted-foreground">{hint}</span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all" style={{ width: `${bar}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{ka ? "სქესი" : "Gender"}</p>
          <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-muted">
            <div className="bg-primary" style={{ width: `${pct(s.female)}%` }} />
            <div className="bg-accent" style={{ width: `${pct(s.male)}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
            <span>{ka ? "ქალი" : "Female"} {s.female}</span>
            <span>{ka ? "კაცი" : "Male"} {s.male}</span>
          </div>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{ka ? "უდიდესი გუნდები" : "Largest teams"}</p>
          <ul className="mt-2 space-y-2">
            {s.depts.map(([name, n]) => (
              <li key={name}>
                <div className="flex justify-between text-sm"><span className="truncate text-foreground">{name}</span><span className="tabular-nums text-muted-foreground">{n}</span></div>
                <div className="mt-1 h-1 rounded-full bg-muted"><div className="h-full rounded-full bg-primary/70" style={{ width: `${pct(n)}%` }} /></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
