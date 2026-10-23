import { useEffect, useMemo, useState } from "react";
import { Plane, Download } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { ReportPageShell } from "@/components/reports/ReportPageShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { exportToExcel } from "@/lib/exportToExcel";
import { immigrationStatus, stageLabel } from "@/lib/immigrationDeadlines";
import { ImmigrationForm, ImmigrationLevelBadge, ImmigrationRow, emptyImmigration } from "@/components/immigration/ImmigrationForm";

interface Emp { id: string; full_name: string; position: string | null; department: string | null; foreign_country: string | null }

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("ka-GE") : "-");

export default function ImmigrationControl() {
  const { language } = useLanguage();
  const en = language === "en";
  const t = (ka: string, e: string) => (en ? e : ka);
  const [emps, setEmps] = useState<Emp[]>([]);
  const [rows, setRows] = useState<Record<string, ImmigrationRow>>({});
  const [dept, setDept] = useState("all");
  const [level, setLevel] = useState("all");
  const [editing, setEditing] = useState<Emp | null>(null);

  const load = async () => {
    const { data: e } = await supabase.from("employees").select("id, full_name, position, department, foreign_country")
      .eq("residency_status", "non_resident").eq("status", "active").order("full_name");
    const { data: im } = await supabase.from("employee_immigration").select("*");
    setEmps((e as Emp[]) || []);
    setRows(Object.fromEntries((im || []).map((r: any) => [r.employee_id, r])));
  };
  useEffect(() => { load(); }, []);

  const list = useMemo(() => emps.map((e) => ({ e, r: rows[e.id] || emptyImmigration(e.id) }))
    .filter(({ e, r }) => (dept === "all" || e.department === dept) && (level === "all" || immigrationStatus(r).level === level)), [emps, rows, dept, level]);
  const depts = [...new Set(emps.map((e) => e.department).filter(Boolean))] as string[];

  const handleExport = () => exportToExcel(list.map(({ e, r }) => {
    const s = immigrationStatus(r);
    return {
      [t("სახელი გვარი", "Full name")]: e.full_name,
      [t("პოზიცია", "Position")]: e.position || "",
      [t("დეპარტამენტი", "Department")]: e.department || "",
      [t("სტატუსი", "Status")]: t("ექსპატი", "Expat"),
      [t("ქვეყანა", "Country")]: e.foreign_country || "",
      [t("სამუშაო ნებართვაზე შეტანა", "Work permit applied")]: fmt(r.work_permit_applied_at),
      [t("უარი", "Rejected")]: r.work_permit_rejected ? t("კი", "Yes") : t("არა", "No"),
      [t("უარის თარიღი", "Rejection date")]: fmt(r.work_permit_rejected_at),
      [t("ხელმეორედ შეტანის თარიღი", "Reapplication date")]: fmt(r.work_permit_reapplied_at),
      [t("ნებართვის მიღების თარიღი", "Work permit received")]: fmt(r.work_permit_received_at),
      [t("ბინადრობაზე შეტანა", "Residence applied")]: fmt(r.residence_applied_at),
      [t("ბინადრობაზე უარი", "Residence rejected")]: r.residence_rejected ? t("კი", "Yes") : t("არა", "No"),
      [t("ბინადრობაზე უარის თარიღი", "Residence rejection date")]: fmt(r.residence_rejected_at),
      [t("ბინადრობაზე ხელმეორედ შეტანა", "Residence reapplied")]: fmt(r.residence_reapplied_at),
      [t("ბინადრობის მიღების თარიღი", "Residence received")]: fmt(r.residence_received_at),
      [t("ბინადრობის ვადის გასვლა", "Residence expiry")]: fmt(r.residence_expires_at),
      [t("ეტაპი", "Stage")]: stageLabel[s.stage][en ? "en" : "ka"],
      [t("ვადა", "Due")]: fmt(s.dueDate),
    };
  }), t("საემიგრაციო_რეპორტი", "immigration_report"));

  return (
    <ReportPageShell title={t("საემიგრაციო კონტროლი", "Immigration control")}
      description={t("არარეზიდენტი თანამშრომლების სამუშაო და ბინადრობის ნებართვები", "Work and residence permits of non-resident staff")}
      icon={Plane} gradient="from-primary to-primary" shadow="shadow-primary/20"
      actions={<Button onClick={handleExport} disabled={!list.length}><Download className="mr-2 h-4 w-4" />{t("ექსპორტი Excel-ში", "Export to Excel")}</Button>}>
      <Card><CardContent className="pt-6 flex flex-wrap gap-4">
        <Select value={dept} onValueChange={setDept}><SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">{t("ყველა დეპარტამენტი", "All departments")}</SelectItem>
            {depts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select>
        <Select value={level} onValueChange={setLevel}><SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("ყველა სტატუსი", "All statuses")}</SelectItem>
            <SelectItem value="critical">{t("ვადა გადაცილებულია", "Overdue")}</SelectItem>
            <SelectItem value="warning">{t("ვადა ახლოვდება", "Due soon")}</SelectItem>
            <SelectItem value="ok">{t("რიგზეა", "On track")}</SelectItem>
            <SelectItem value="none">{t("მონაცემი არ არის", "No data")}</SelectItem>
          </SelectContent></Select>
      </CardContent></Card>
      <Card><CardContent className="pt-6 overflow-x-auto">
        <Table>
          <TableHeader><TableRow>
            <TableHead>{t("სახელი გვარი", "Full name")}</TableHead><TableHead>{t("პოზიცია", "Position")}</TableHead>
            <TableHead>{t("დეპარტამენტი", "Department")}</TableHead><TableHead>{t("ნებართვის მიღება", "Permit received")}</TableHead>
            <TableHead>{t("ბინადრობის მიღება", "Residence received")}</TableHead><TableHead>{t("ვადის გასვლა", "Expiry")}</TableHead>
            <TableHead>{t("სტატუსი", "Status")}</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {list.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">{t("არარეზიდენტი თანამშრომლები არ მოიძებნა", "No non-resident employees")}</TableCell></TableRow>
              : list.map(({ e, r }) => (
                <TableRow key={e.id} className="cursor-pointer" onClick={() => setEditing(e)}>
                  <TableCell className="font-medium">{e.full_name}</TableCell><TableCell>{e.position}</TableCell><TableCell>{e.department}</TableCell>
                  <TableCell>{fmt(r.work_permit_received_at)}</TableCell><TableCell>{fmt(r.residence_received_at)}</TableCell>
                  <TableCell>{fmt(r.residence_expires_at)}</TableCell><TableCell><ImmigrationLevelBadge row={r} /></TableCell>
                </TableRow>))}
          </TableBody>
        </Table>
      </CardContent></Card>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.full_name}</DialogTitle></DialogHeader>
          {editing && <ImmigrationForm employeeId={editing.id} onSaved={() => { setEditing(null); load(); }} />}
        </DialogContent>
      </Dialog>
    </ReportPageShell>
  );
}
