import { Clock, CheckCircle2, CalendarDays, XCircle } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface Req { status: string; start_date?: string; end_date?: string; created_at?: string }

export function RequestKpiCards({ requests, activeLabel }: { requests: Req[]; activeLabel?: { ka: string; en: string } }) {
  const { language } = useLanguage();
  const ka = language !== "en";
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const pending = requests.filter((r) => r.status === "pending").length;
  const approvedMonth = requests.filter((r) => r.status === "approved" && (r.created_at ?? "") >= monthStart).length;
  const activeToday = requests.filter((r) => r.status === "approved" && r.start_date && r.end_date && r.start_date <= today && r.end_date >= today).length;
  const rejected = requests.filter((r) => r.status === "rejected").length;
  const items = [
    { icon: Clock, label: ka ? "მოლოდინში" : "Pending review", value: pending, tone: "text-warning", pulse: pending > 0 },
    { icon: CheckCircle2, label: ka ? "ამ თვეში დამტკიცებული" : "Approved this month", value: approvedMonth, tone: "text-success" },
    { icon: CalendarDays, label: activeLabel ? (ka ? activeLabel.ka : activeLabel.en) : (ka ? "დღეს არ არიან" : "Away today"), value: activeToday, tone: "text-primary" },
    { icon: XCircle, label: ka ? "უარყოფილი" : "Rejected", value: rejected, tone: "text-destructive" },
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map(({ icon: Icon, label, value, tone, pulse }) => (
        <div key={label} className="talent-card relative rounded-2xl border border-border/60 bg-card/70 backdrop-blur p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{label}</span>
            <span className="relative">
              <Icon className={`h-4 w-4 ${tone}`} />
              {pulse && <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-warning animate-pulse" />}
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{value}</div>
        </div>
      ))}
    </div>
  );
}
