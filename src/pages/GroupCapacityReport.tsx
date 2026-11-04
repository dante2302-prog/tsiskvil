import { useEffect, useState } from "react";
import { format, subDays } from "date-fns";
import { XLSX } from "@/lib/xlsxCompat";
import { Download, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { classifyWorkers, spanHours } from "@/lib/groupCapacity";

interface DayRow {
  groupId: string; groupName: string; date: string;
  limit: number; planned: number; actual: number;
  workers: { name: string; checkIn: string; checkOut: string | null; hours: number; overLimit: boolean; shiftBy: string | null; shiftAt: string | null }[];
}

export default function GroupCapacityReport() {
  const { language } = useLanguage();
  const en = language === "en";
  const tx = (ka: string, e: string) => (en ? e : ka);
  const [from, setFrom] = useState(format(subDays(new Date(), 1), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(subDays(new Date(), 1), "yyyy-MM-dd"));
  const [groupId, setGroupId] = useState("all");
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<DayRow[]>([]);
  const [onlyBreaches, setOnlyBreaches] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.from("employee_groups").select("id,name").order("name").then(({ data }) => setGroups(data || []));
  }, []);

  const load = async () => {
    setLoading(true);
    const gs = groupId === "all" ? groups : groups.filter((g) => g.id === groupId);
    const gIds = gs.map((g) => g.id);
    if (!gIds.length) { setRows([]); setLoading(false); return; }
    const [{ data: lim }, { data: mem }] = await Promise.all([
      supabase.from("employee_group_daily_limits").select("group_id,weekday,limit_hours").in("group_id", gIds),
      supabase.from("employee_group_members").select("group_id,employee_id").in("group_id", gIds),
    ]);
    const empIds = [...new Set((mem || []).map((m) => m.employee_id))];
    const [{ data: att }, { data: sh }, { data: emps }] = await Promise.all([
      supabase.from("attendance").select("employee_id,date,check_in,check_out").in("employee_id", empIds).gte("date", from).lte("date", to).not("check_in", "is", null).is("deleted_at", null),
      supabase.from("shift_schedules").select("employee_id,shift_date,start_time,end_time,break_duration,created_by,created_at").in("employee_id", empIds).gte("shift_date", from).lte("shift_date", to),
      supabase.from("employees").select("id,full_name,user_id").in("id", empIds),
    ]);
    const empName = new Map((emps || []).map((e) => [e.id, e.full_name || ""]));
    const userName = new Map((emps || []).filter((e) => e.user_id).map((e) => [e.user_id!, e.full_name || ""]));
    const out: DayRow[] = [];
    const dates = new Set<string>([...(att || []).map((a) => a.date), ...(sh || []).map((s) => s.shift_date)]);
    for (const g of gs) {
      const ids = new Set((mem || []).filter((m) => m.group_id === g.id).map((m) => m.employee_id));
      for (const date of [...dates].sort()) {
        const wd = new Date(date + "T00:00:00").getDay();
        const l = (lim || []).find((x) => x.group_id === g.id && x.weekday === wd);
        if (!l) continue;
        const shifts = (sh || []).filter((s) => ids.has(s.employee_id) && s.shift_date === date);
        const planned = shifts.reduce((s, x) => s + spanHours(x.start_time, x.end_time, x.break_duration || 0), 0);
        const dayAtt = (att || []).filter((a) => ids.has(a.employee_id) && a.date === date);
        const workerHours = dayAtt.map((a) => {
          const s = shifts.find((x) => x.employee_id === a.employee_id);
          const hours = a.check_out ? spanHours(a.check_in!, a.check_out) : s ? spanHours(s.start_time, s.end_time, s.break_duration || 0) : 8;
          return { employeeId: a.employee_id, checkIn: a.check_in!.slice(0, 5), hours };
        });
        const classified = classifyWorkers(workerHours, Number(l.limit_hours));
        const actual = workerHours.reduce((s, w) => s + w.hours, 0);
        if (!dayAtt.length && !shifts.length) continue;
        out.push({
          groupId: g.id, groupName: g.name, date, limit: Number(l.limit_hours), planned, actual,
          workers: classified.map((w) => {
            const a = dayAtt.find((x) => x.employee_id === w.employeeId)!;
            const s = shifts.find((x) => x.employee_id === w.employeeId);
            return { name: empName.get(w.employeeId) || "", checkIn: w.checkIn, checkOut: a.check_out?.slice(0, 5) || null, hours: w.hours, overLimit: w.overLimit,
              shiftBy: s?.created_by ? userName.get(s.created_by) || "—" : null, shiftAt: s?.created_at || null };
          }),
        });
      }
    }
    setRows(out);
    setLoading(false);
  };

  useEffect(() => { if (groups.length) load(); }, [groups]);

  const visible = onlyBreaches ? rows.filter((r) => r.actual > r.limit || r.planned > r.limit) : rows;

  const exportXlsx = () => {
    const data = visible.flatMap((r) => r.workers.map((w, i) => ({
      [tx("ჯგუფი", "Group")]: r.groupName, [tx("თარიღი", "Date")]: r.date, [tx("ლიმიტი", "Limit")]: r.limit,
      [tx("დაგეგმილი", "Planned")]: +r.planned.toFixed(2), [tx("ფაქტობრივი", "Actual")]: +r.actual.toFixed(2),
      "#": i + 1, [tx("თანამშრომელი", "Employee")]: w.name, [tx("შემოსვლა", "In")]: w.checkIn, [tx("გასვლა", "Out")]: w.checkOut || "",
      [tx("საათი", "Hours")]: +w.hours.toFixed(2), [tx("სტატუსი", "Status")]: w.overLimit ? tx("ლიმიტს ზემოთ", "Over limit") : tx("ლიმიტის ფარგლებში", "Within limit"),
      [tx("ცვლა დაამატა", "Shift added by")]: w.shiftBy || "", [tx("დამატების დრო", "Added at")]: w.shiftAt ? format(new Date(w.shiftAt), "yyyy-MM-dd HH:mm") : "",
    })));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Breaches");
    XLSX.writeFile(wb, `group-capacity-${from}_${to}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{tx("ჯგუფის ლიმიტის გადაცდომები", "Group limit breaches")}</h1>
        <p className="text-sm text-muted-foreground">{tx("ჯგუფის დღიური საათების ლიმიტი vs რეალური დასწრება", "Group daily hour limit vs actual attendance")}</p>
      </div>
      <Card>
        <CardContent className="pt-6 flex flex-wrap gap-3 items-end">
          <div><Label>{tx("დან", "From")}</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><Label>{tx("მდე", "To")}</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div className="min-w-[200px]"><Label>{tx("ჯგუფი", "Group")}</Label>
            <Select value={groupId} onValueChange={setGroupId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tx("ყველა", "All")}</SelectItem>
                {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={load} disabled={loading}>{tx("ჩვენება", "Show")}</Button>
          <Button variant="outline" onClick={() => setOnlyBreaches((v) => !v)}>{onlyBreaches ? tx("ყველა დღე", "All days") : tx("მხოლოდ გადაცდომები", "Breaches only")}</Button>
          <Button variant="outline" onClick={exportXlsx} disabled={!visible.length}><Download className="h-4 w-4 mr-1" />Excel</Button>
        </CardContent>
      </Card>

      {!loading && visible.length === 0 && <p className="text-sm text-muted-foreground">{tx("გადაცდომა არ მოიძებნა.", "No breaches found.")}</p>}

      {visible.map((r) => {
        const breach = r.actual > r.limit;
        return (
          <Card key={r.groupId + r.date} className={breach ? "border-destructive" : ""}>
            <CardHeader>
              <CardTitle className="text-base flex flex-wrap items-center gap-2">
                {r.groupName} — {r.date}
                {breach && <Badge variant="destructive"><AlertTriangle className="h-3 w-3 mr-1" />{tx("კრიტიკული გადაცდომა", "Critical breach")}</Badge>}
                {r.planned > r.limit && <Badge variant="outline">{tx("გრაფიკი ლიმიტს ზემოთ", "Schedule over limit")}</Badge>}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {tx("ლიმიტი", "Limit")}: {r.limit} h · {tx("დაგეგმილი", "Planned")}: {r.planned.toFixed(1)} h · {tx("ფაქტობრივი", "Actual")}: {r.actual.toFixed(1)} h · {tx("სხვაობა", "Difference")}: {(r.actual - r.limit).toFixed(1)} h
              </p>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>#</TableHead><TableHead>{tx("თანამშრომელი", "Employee")}</TableHead>
                  <TableHead>{tx("შემოსვლა", "In")}</TableHead><TableHead>{tx("გასვლა", "Out")}</TableHead>
                  <TableHead>{tx("საათი", "Hours")}</TableHead><TableHead>{tx("სტატუსი", "Status")}</TableHead>
                  <TableHead>{tx("ცვლა დაამატა", "Shift added by")}</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {r.workers.map((w, i) => (
                    <TableRow key={i} className={w.overLimit ? "bg-destructive/5" : ""}>
                      <TableCell>{i + 1}</TableCell><TableCell>{w.name}</TableCell>
                      <TableCell>{w.checkIn}</TableCell><TableCell>{w.checkOut || "—"}</TableCell>
                      <TableCell>{w.hours.toFixed(1)}</TableCell>
                      <TableCell>{w.overLimit ? <Badge variant="destructive">{tx("ლიმიტს ზემოთ", "Over limit")}</Badge> : <Badge variant="secondary">{tx("ლიმიტის ფარგლებში", "Within limit")}</Badge>}</TableCell>
                      <TableCell className="text-xs">{w.shiftBy ? `${w.shiftBy} · ${w.shiftAt ? format(new Date(w.shiftAt), "yyyy-MM-dd HH:mm") : ""}` : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
