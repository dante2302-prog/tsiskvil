import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Loader2 } from "lucide-react";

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
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{L("სამუშაო გრაფიკები და ცვლები", "Work schedules & shifts")}</h1>
      <Tabs value={active} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
        <TabsList className="flex h-auto flex-wrap justify-start">
          {visible.map((t) => <TabsTrigger key={t.key} value={t.key}>{t.label}</TabsTrigger>)}
        </TabsList>
        {visible.map((t) => (
          <TabsContent key={t.key} value={t.key} className="mt-4">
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
