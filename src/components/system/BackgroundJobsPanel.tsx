import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";

const JOBS: { name: string; ka: string; en: string }[] = [
  { name: "auto-checkout", ka: "ყოველდღე 23:30", en: "Daily 23:30" },
  { name: "daily-notifications", ka: "ყოველდღე 09:00", en: "Daily 09:00" },
  { name: "attendance-reminders", ka: "ორშ–პარ 08:45", en: "Mon–Fri 08:45" },
  { name: "auto-lateness-check", ka: "ორშ–პარ 10:15", en: "Mon–Fri 10:15" },
  { name: "check-missing-schedules", ka: "ყოველდღე 18:00", en: "Daily 18:00" },
  { name: "contract-expiry-notifications", ka: "ყოველდღე 09:30", en: "Daily 09:30" },
  { name: "document-reminders", ka: "ყოველდღე 09:30", en: "Daily 09:30" },
  { name: "overtime-reminder", ka: "ორშ–პარ 18:30", en: "Mon–Fri 18:30" },
  { name: "calculate-attendance-points", ka: "ყოველდღე 00:15", en: "Daily 00:15" },
  { name: "compliance-check", ka: "ორშაბათი 08:00", en: "Monday 08:00" },
];

type Run = { job_name: string; started_at: string; status: string; http_status: number | null };

export function BackgroundJobsPanel() {
  const { language } = useLanguage();
  const ka = language === "ka";
  const [last, setLast] = useState<Record<string, Run>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("cron_run_log")
      .select("job_name, started_at, status, http_status")
      .order("started_at", { ascending: false })
      .limit(300);
    const map: Record<string, Run> = {};
    for (const r of (data || []) as Run[]) if (!map[r.job_name]) map[r.job_name] = r;
    setLast(map);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const statusBadge = (r?: Run) => {
    if (!r) return <Badge variant="outline">{ka ? "ჯერ არ გაშვებულა" : "Not run yet"}</Badge>;
    if (r.status === "success") return <Badge>{ka ? "წარმატებული" : "Success"}</Badge>;
    if (r.status === "unauthorized") return <Badge variant="destructive">{ka ? "ავტორიზაცია ვერ მოხერხდა" : "Unauthorized"}</Badge>;
    return <Badge variant="destructive">{ka ? "შეცდომა" : "Error"}</Badge>;
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{ka ? "ფონური დავალებები (თბილისის დროით)" : "Background jobs (Tbilisi time)"}</CardTitle>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> {ka ? "განახლება" : "Refresh"}
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-muted-foreground text-left">
            <tr>
              <th className="py-2 pr-3">{ka ? "დავალება" : "Job"}</th>
              <th className="py-2 pr-3">{ka ? "განრიგი" : "Schedule"}</th>
              <th className="py-2 pr-3">{ka ? "ბოლო გაშვება" : "Last run"}</th>
              <th className="py-2 pr-3">{ka ? "სტატუსი" : "Status"}</th>
              <th className="py-2">HTTP</th>
            </tr>
          </thead>
          <tbody>
            {JOBS.map((j) => {
              const r = last[j.name];
              return (
                <tr key={j.name} className="border-t border-border">
                  <td className="py-2 pr-3 font-mono text-xs">{j.name}</td>
                  <td className="py-2 pr-3">{ka ? j.ka : j.en}</td>
                  <td className="py-2 pr-3">
                    {r ? new Date(r.started_at).toLocaleString(ka ? "ka-GE" : "en-GB", { timeZone: "Asia/Tbilisi" }) : "—"}
                  </td>
                  <td className="py-2 pr-3">{statusBadge(r)}</td>
                  <td className="py-2 font-mono text-xs">{r?.http_status ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
