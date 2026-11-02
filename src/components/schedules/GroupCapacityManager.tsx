import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Plus, Trash2, Save, Users, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { usageLevel } from "@/lib/groupCapacity";

const WEEKDAYS_KA = ["კვ", "ორშ", "სამ", "ოთხ", "ხუთ", "პარ", "შაბ"];
const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

interface Group { id: string; name: string; description: string | null; department_name: string | null }
interface Usage { limit_hours: number | null; planned_hours: number; actual_hours: number }

export function GroupUsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const level = usageLevel(used, limit);
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 100;
  const color = level === "critical" ? "[&>div]:bg-destructive" : level === "warning" ? "[&>div]:bg-warning" : "[&>div]:bg-primary";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={level === "critical" ? "text-destructive font-semibold" : "font-medium"}>
          {used.toFixed(1)} / {limit} h
        </span>
      </div>
      <Progress value={pct} className={`h-2 ${color}`} />
    </div>
  );
}

export default function GroupCapacityManager() {
  const { language } = useLanguage();
  const en = language === "en";
  const tx = (ka: string, e: string) => (en ? e : ka);
  const days = en ? WEEKDAYS_EN : WEEKDAYS_KA;

  const [groups, setGroups] = useState<Group[]>([]);
  const [limits, setLimits] = useState<Record<string, Record<number, string>>>({});
  const [members, setMembers] = useState<Record<string, string[]>>({});
  const [usage, setUsage] = useState<Record<string, Usage>>({});
  const [employees, setEmployees] = useState<{ id: string; full_name: string | null; department: string | null }[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [newName, setNewName] = useState("");
  const [newDept, setNewDept] = useState("");
  const [memberDialog, setMemberDialog] = useState<string | null>(null);
  const [memberSel, setMemberSel] = useState<string[]>([]);
  const [dialogDept, setDialogDept] = useState("");
  const [search, setSearch] = useState("");
  const today = format(new Date(), "yyyy-MM-dd");

  const load = async () => {
    const [g, l, m, e, d] = await Promise.all([
      supabase.from("employee_groups").select("id,name,description,department_name").order("name"),
      supabase.from("employee_group_daily_limits").select("group_id,weekday,limit_hours"),
      supabase.from("employee_group_members").select("group_id,employee_id"),
      supabase.from("employees").select("id,full_name,department").order("full_name"),
      supabase.from("departments").select("id,name").eq("is_active", true).order("name"),
    ]);
    setDepartments((d.data || []) as any);
    const gs = (g.data || []) as Group[];
    setGroups(gs);
    const lm: Record<string, Record<number, string>> = {};
    (l.data || []).forEach((r: any) => { (lm[r.group_id] ||= {})[r.weekday] = String(r.limit_hours); });
    setLimits(lm);
    const mm: Record<string, string[]> = {};
    (m.data || []).forEach((r: any) => { (mm[r.group_id] ||= []).push(r.employee_id); });
    setMembers(mm);
    setEmployees((e.data || []) as any);
    const us: Record<string, Usage> = {};
    await Promise.all(gs.map(async (grp) => {
      const { data } = await supabase.rpc("group_hours_used", { _group_id: grp.id, _date: today });
      if (data?.[0]) us[grp.id] = data[0] as Usage;
    }));
    setUsage(us);
  };

  useEffect(() => { load(); }, []);

  const deptEmployees = (deptName: string) => employees.filter((e) => e.department === deptName).map((e) => e.id);

  const pickNewDept = (name: string) => { setNewDept(name); setNewName(name); };

  const createGroup = async () => {
    if (!newName.trim()) return;
    const { data, error } = await supabase.from("employee_groups").insert({ name: newName.trim(), department_name: newDept || null }).select("id").single();
    if (error || !data) return toast.error(tx("ჯგუფის შექმნა ვერ მოხერხდა", "Could not create group"));
    const ids = newDept ? deptEmployees(newDept) : [];
    if (ids.length) {
      await supabase.from("employee_group_members").insert(ids.map((employee_id) => ({ group_id: data.id, employee_id })));
    }
    setNewName(""); setNewDept("");
    toast.success(tx(`ჯგუფი შეიქმნა${ids.length ? ` (${ids.length} თანამშრომელი)` : ""}`, `Group created${ids.length ? ` (${ids.length} staff)` : ""}`));
    load();
  };

  const deleteGroup = async (id: string) => {
    if (!confirm(tx("წავშალოთ ჯგუფი?", "Delete this group?"))) return;
    await supabase.from("employee_groups").delete().eq("id", id);
    load();
  };

  const saveLimits = async (groupId: string) => {
    const row = limits[groupId] || {};
    const toUpsert = ORDER.filter((d) => row[d] !== undefined && row[d] !== "")
      .map((d) => ({ group_id: groupId, weekday: d, limit_hours: Number(row[d]) }));
    const toDelete = ORDER.filter((d) => row[d] === undefined || row[d] === "");
    if (toUpsert.some((r) => isNaN(r.limit_hours) || r.limit_hours < 0)) {
      return toast.error(tx("ლიმიტი უნდა იყოს დადებითი რიცხვი", "Limit must be a positive number"));
    }
    const { error } = toUpsert.length
      ? await supabase.from("employee_group_daily_limits").upsert(toUpsert, { onConflict: "group_id,weekday" })
      : { error: null };
    if (toDelete.length) await supabase.from("employee_group_daily_limits").delete().eq("group_id", groupId).in("weekday", toDelete);
    if (error) return toast.error(tx("შენახვა ვერ მოხერხდა", "Could not save"));
    toast.success(tx("ლიმიტები შეინახა", "Limits saved"));
    load();
  };

  const openMembers = (g: Group) => { setMemberSel(members[g.id] || []); setSearch(""); setDialogDept(g.department_name || ""); setMemberDialog(g.id); };

  const saveMembers = async () => {
    if (!memberDialog) return;
    const current = members[memberDialog] || [];
    const add = memberSel.filter((x) => !current.includes(x));
    const remove = current.filter((x) => !memberSel.includes(x));
    if (remove.length) await supabase.from("employee_group_members").delete().eq("group_id", memberDialog).in("employee_id", remove);
    if (add.length) {
      const { error } = await supabase.from("employee_group_members").insert(add.map((employee_id) => ({ group_id: memberDialog, employee_id })));
      if (error) return toast.error(tx("შენახვა ვერ მოხერხდა", "Could not save"));
    }
    setMemberDialog(null);
    load();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-base">{tx("ახალი ჯგუფი", "New group")}</CardTitle></CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-2">
          <select aria-label={tx("დეპარტამენტი", "Department")} value={newDept} onChange={(e) => pickNewDept(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm sm:w-56">
            <option value="">{tx("დეპარტამენტი (არასავალდებულო)", "Department (optional)")}</option>
            {departments.map((d) => <option key={d.id} value={d.name}>{d.name} ({deptEmployees(d.name).length})</option>)}
          </select>
          <Input placeholder={tx("მაგ. ლუდის თანამშრომლები", "e.g. Brewery staff")} value={newName} onChange={(e) => setNewName(e.target.value)} />
          <Button onClick={createGroup}><Plus className="h-4 w-4 mr-1" />{tx("დამატება", "Add")}</Button>
        </CardContent>
      </Card>

      {groups.length === 0 && <p className="text-sm text-muted-foreground">{tx("ჯგუფები ჯერ არ არის.", "No groups yet.")}</p>}

      {groups.map((g) => {
        const u = usage[g.id];
        const limit = u?.limit_hours;
        const over = limit != null && u.actual_hours > limit;
        return (
          <Card key={g.id} className={over ? "border-destructive" : ""}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                {g.name}
                <Badge variant="secondary">{(members[g.id] || []).length} {tx("თანამშრომელი", "staff")}</Badge>
                {g.department_name && <Badge variant="outline">{g.department_name}</Badge>}
                {over && <Badge variant="destructive"><AlertTriangle className="h-3 w-3 mr-1" />{tx("ლიმიტი გადაჭარბებულია", "Limit exceeded")}</Badge>}
              </CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => openMembers(g)}><Users className="h-4 w-4 mr-1" />{tx("წევრები", "Members")}</Button>
                <Button variant="ghost" size="icon" aria-label={tx("წაშლა", "Delete")} onClick={() => deleteGroup(g.id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {limit != null ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <GroupUsageBar label={tx("დღეს დაგეგმილი", "Planned today")} used={Number(u.planned_hours)} limit={Number(limit)} />
                  <GroupUsageBar label={tx("დღეს ფაქტობრივი (დასწრება)", "Actual today (attendance)")} used={Number(u.actual_hours)} limit={Number(limit)} />
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{tx("დღისთვის ლიმიტი არ არის მითითებული.", "No limit set for today.")}</p>
              )}
              <div>
                <Label className="text-xs">{tx("დღიური ლიმიტი საათებში (რეგულარული + ზეგანაკვეთური)", "Daily limit in hours (regular + overtime)")}</Label>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 mt-2 items-end">
                  {ORDER.map((d) => (
                    <div key={d}>
                      <span className="text-xs text-muted-foreground">{days[d]}</span>
                      <Input type="number" min={0} step="0.5" value={limits[g.id]?.[d] ?? ""}
                        onChange={(e) => setLimits((p) => ({ ...p, [g.id]: { ...(p[g.id] || {}), [d]: e.target.value } }))} />
                    </div>
                  ))}
                  <Button size="sm" onClick={() => saveLimits(g.id)}><Save className="h-4 w-4 mr-1" />{tx("შენახვა", "Save")}</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={!!memberDialog} onOpenChange={(o) => !o && setMemberDialog(null)}>
        <DialogContent className="max-h-[80vh] flex flex-col">
          <DialogHeader><DialogTitle>{tx("ჯგუფის წევრები", "Group members")}</DialogTitle></DialogHeader>
          <div className="flex gap-2">
            <select aria-label={tx("დეპარტამენტი", "Department")} value={dialogDept} onChange={(e) => setDialogDept(e.target.value)}
              className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm">
              <option value="">{tx("ყველა დეპარტამენტი", "All departments")}</option>
              {departments.map((d) => <option key={d.id} value={d.name}>{d.name} ({deptEmployees(d.name).length})</option>)}
            </select>
            {dialogDept && (
              <Button variant="outline" onClick={() => setMemberSel((p) => Array.from(new Set([...p, ...deptEmployees(dialogDept)])))}>
                {tx("ყველას მონიშვნა", "Select all")}
              </Button>
            )}
          </div>
          {(() => {
            const g = groups.find((x) => x.id === memberDialog);
            const out = g?.department_name
              ? (members[g.id] || []).filter((id) => (employees.find((e) => e.id === id)?.department || "") !== g.department_name!).length
              : 0;
            return out > 0 ? (
              <p className="text-xs text-muted-foreground">
                {tx(`ამ ჯგუფში არის ${out} თანამშრომელი სხვა დეპარტამენტიდან — სანახავად აირჩიეთ „ყველა დეპარტამენტი“`, `${out} staff from another department are in this group — pick "All departments" to see them`)}
              </p>
            ) : null;
          })()}
          <Input placeholder={tx("ძებნა...", "Search...")} value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="overflow-y-auto space-y-1 flex-1">
            {employees.filter((e) => (!dialogDept || e.department === dialogDept) && (e.full_name || "").toLowerCase().includes(search.toLowerCase())).map((e) => (
              <label key={e.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-muted cursor-pointer">
                <Checkbox checked={memberSel.includes(e.id)}
                  onCheckedChange={(c) => setMemberSel((p) => c ? [...p, e.id] : p.filter((x) => x !== e.id))} />
                <span className="text-sm">{e.full_name}</span>
                {e.department && <Badge variant="outline" className="ml-auto text-xs">{e.department}</Badge>}
              </label>
            ))}
          </div>
          <Button onClick={saveMembers}>{tx("შენახვა", "Save")}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
