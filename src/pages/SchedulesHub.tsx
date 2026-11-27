import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Loader2, CalendarDays, Users, LayoutTemplate, Layers, BarChart3 } from "lucide-react";

const ShiftSchedules = lazy(() => import("./ShiftSchedules"));
const WorkSchedules = lazy(() => import("./WorkSchedules"));
const ScheduleTemplates = lazy(() => import("./ScheduleTemplates"));
const GroupCapacityReport = lazy(() => import("./GroupCapacityReport"));
const UnscheduledAttendanceReport = lazy(() => import("./UnscheduledAttendanceReport"));

type TabKey = "shifts" | "assignments" | "templates" | "groups" | "reports";

export default function SchedulesHub() {
  const { userRole } = useAuth();
  const { language } = useLanguage();
  const L = (ka: string, en: string) => (language === "en" ? en : ka);
  const isAdminHr = userRole === "admin" || userRole === "hr_manager";
  const icons = { shifts: CalendarDays, assignments: Users, templates: LayoutTemplate, groups: Layers, reports: BarChart3 } as const;
  const tabs: { key: TabKey; label: string; adminOnly?: boolean }[] = [
    { key: "shifts", label: L("ცვლების კალენდარი", "Shift calendar") },
    { key: "assignments", label: L("თანამშრომლების განაწილება", "Employee assignments") },
    { key: "templates", label: L("შაბლონების ბიბლიოთეკა", "Template library"), adminOnly: true },
    { key: "groups", label: L("ჯგუფები და ლიმიტები", "Groups & limits"), adminOnly: true },
    { key: "reports", label: L("რეპორტები", "Reports"), adminOnly: true },
  ];
  const visible = tabs.filter((t) => !t.adminOnly || isAdminHr);
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab") as TabKey | null;
  const active = visible.some((t) => t.key === requested) ? requested! : "shifts";

  const render = (k: TabKey) => {
    switch (k) {
      case "shifts": return <ShiftSchedules />;
      case "assignments": return <WorkSchedules />;
      case "templates": return <ScheduleTemplates />;
      case "groups": return <GroupCapacityReport />;
      case "reports": return <UnscheduledAttendanceReport />;
    }
  };

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-2xl border bg-card p-6 shadow-sm">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
            <CalendarDays className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{L("სამუშაო გრაფიკები და ცვლები", "Work schedules & shifts")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{L("ცვლები, განაწილება და შაბლონები ერთ სივრცეში", "Shifts, assignments and templates in one place")}</p>
          </div>
        </div>
      </header>
      <Tabs value={active} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
        <div className="sticky top-0 z-20 -mx-1 overflow-x-auto px-1 py-1 backdrop-blur supports-[backdrop-filter]:bg-background/70">
          <TabsList className="inline-flex h-auto gap-1 rounded-xl border bg-muted/60 p-1">
            {visible.map((t) => {
              const Icon = icons[t.key];
              return (
                <TabsTrigger key={t.key} value={t.key} className="gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm transition-all data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
                  <Icon className="h-4 w-4" />{t.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>
        {visible.map((t) => (
          <TabsContent key={t.key} value={t.key} className="mt-4 animate-in fade-in-50 slide-in-from-bottom-1 duration-300">
            {active === t.key && (
              <Suspense fallback={<div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}>
                {render(t.key)}
              </Suspense>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
