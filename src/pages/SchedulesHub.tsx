import { lazy, Suspense, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Loader2, CalendarDays, Users, LayoutTemplate, Layers, BarChart3, MoreHorizontal } from "lucide-react";

const RosterMatrix = lazy(() => import("@/components/schedules/RosterMatrix"));
const ShiftSchedules = lazy(() => import("./ShiftSchedules"));
const WorkSchedules = lazy(() => import("./WorkSchedules"));
const ScheduleTemplates = lazy(() => import("./ScheduleTemplates"));
const GroupCapacityReport = lazy(() => import("./GroupCapacityReport"));
const UnscheduledAttendanceReport = lazy(() => import("./UnscheduledAttendanceReport"));

type PanelKey = "assignments" | "templates" | "groups" | "reports" | "advanced";

const Fallback = () => (
  <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
);

export default function SchedulesHub() {
  const { userRole } = useAuth();
  const { language } = useLanguage();
  const L = (ka: string, en: string) => (language === "en" ? en : ka);
  const isAdminHr = userRole === "admin" || userRole === "hr_manager";
  const tools: { key: PanelKey; label: string; icon: typeof Users; adminOnly?: boolean }[] = [
    { key: "templates", label: L("შაბლონები", "Templates"), icon: LayoutTemplate, adminOnly: true },
    { key: "assignments", label: L("ჯგუფის განაწილება", "Bulk assignment"), icon: Users },
    { key: "groups", label: L("ჯგუფების მართვა", "Manage groups"), icon: Layers, adminOnly: true },
    { key: "reports", label: L("რეპორტები", "Reports"), icon: BarChart3, adminOnly: true },
    { key: "advanced", label: L("დამატებითი", "More tools"), icon: MoreHorizontal, adminOnly: true },
  ];
  const visible = tools.filter((t) => !t.adminOnly || isAdminHr);
  const [params, setParams] = useSearchParams();
  // Legacy ?tab= links open the matching panel over the matrix.
  const legacy = params.get("tab") as PanelKey | null;
  const [panel, setPanel] = useState<PanelKey | null>(visible.some((t) => t.key === legacy) ? legacy : null);
  const [revision, setRevision] = useState(0);
  const close = () => { setPanel(null); setRevision(value => value + 1); if (params.get("tab")) setParams({}, { replace: true }); };
  const current = visible.find((t) => t.key === panel);

  const render = (k: PanelKey) => {
    switch (k) {
      case "assignments": return <WorkSchedules />;
      case "templates": return <ScheduleTemplates />;
      case "groups": return <GroupCapacityReport />;
      case "reports": return <UnscheduledAttendanceReport />;
      case "advanced": return <ShiftSchedules />;
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border bg-card text-primary">
            <CalendarDays className="h-5 w-5" />
          </div>
          <h1 className="break-words text-xl font-bold sm:text-2xl">{L("გრაფიკები და ცვლები", "Schedules & shifts")}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {visible.map((t) => (
            <Button key={t.key} variant="outline" size="sm" className="gap-2" onClick={() => setPanel(t.key)}>
              <t.icon className="h-4 w-4" />{t.label}
            </Button>
          ))}
        </div>
      </header>
      <Suspense fallback={<Fallback />}><RosterMatrix revision={revision} /></Suspense>
      <Sheet open={!!current} onOpenChange={(o) => !o && close()}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-4xl">
          <SheetHeader><SheetTitle>{current?.label}</SheetTitle></SheetHeader>
          <div className="mt-4">{current && <Suspense fallback={<Fallback />}>{render(current.key)}</Suspense>}</div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
