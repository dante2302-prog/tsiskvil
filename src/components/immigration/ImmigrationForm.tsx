import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { immigrationStatus, stageLabel } from "@/lib/immigrationDeadlines";

export interface ImmigrationRow {
  id?: string;
  employee_id: string;
  work_permit_applied_at: string | null;
  work_permit_received_at: string | null;
  work_permit_rejected: boolean;
  work_permit_rejected_at: string | null;
  work_permit_reapplied_at: string | null;
  residence_applied: boolean;
  residence_applied_at: string | null;
  residence_rejected: boolean;
  residence_rejected_at: string | null;
  residence_reapplied_at: string | null;
  residence_received: boolean;
  residence_received_at: string | null;
  residence_expires_at: string | null;
  notes: string | null;
}

export const emptyImmigration = (employee_id: string): ImmigrationRow => ({
  employee_id, work_permit_applied_at: null, work_permit_received_at: null, work_permit_rejected: false, work_permit_rejected_at: null, work_permit_reapplied_at: null, residence_applied: false,
  residence_applied_at: null, residence_rejected: false, residence_rejected_at: null, residence_reapplied_at: null, residence_received: false, residence_received_at: null, residence_expires_at: null, notes: null,
});

export function ImmigrationLevelBadge({ row }: { row: ImmigrationRow }) {
  const { language } = useLanguage();
  const en = language === "en";
  const s = immigrationStatus(row);
  const variant = s.level === "critical" ? "destructive" : s.level === "warning" ? "secondary" : "outline";
  let label = stageLabel[s.stage][en ? "en" : "ka"];
  if (s.stage === "residence_reapplied" && row.residence_reapplied_at) label += ` (${new Date(row.residence_reapplied_at).toLocaleDateString("ka-GE")})`;
  if (s.stage === "reapplied" && row.work_permit_reapplied_at) label += ` (${new Date(row.work_permit_reapplied_at).toLocaleDateString("ka-GE")})`;
  const days = s.daysLeft === null ? "" : s.daysLeft < 0 ? ` · ${en ? "overdue" : "გადაცილება"} ${-s.daysLeft}${en ? "d" : " დღე"}` : ` · ${s.daysLeft}${en ? "d" : " დღე"}`;
  return <Badge variant={variant}>{label}{days}</Badge>;
}

export function ImmigrationForm({ employeeId, onSaved }: { employeeId: string; onSaved?: () => void }) {
  const { language } = useLanguage();
  const en = language === "en";
  const t = (ka: string, e: string) => (en ? e : ka);
  const [row, setRow] = useState<ImmigrationRow>(emptyImmigration(employeeId));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("employee_immigration").select("*").eq("employee_id", employeeId).maybeSingle()
      .then(({ data }) => setRow(data ? (data as ImmigrationRow) : emptyImmigration(employeeId)));
  }, [employeeId]);

  const set = (k: keyof ImmigrationRow, v: any) => setRow((r) => ({ ...r, [k]: v === "" ? null : v }));

  const save = async () => {
    setSaving(true);
    const { id, ...payload } = row as any;
    const { error } = await supabase.from("employee_immigration").upsert(payload, { onConflict: "employee_id" });
    setSaving(false);
    if (error) { toast.error(t("შენახვა ვერ მოხერხდა", "Could not save")); return; }
    toast.success(t("შენახულია", "Saved"));
    onSaved?.();
  };

  const dateField = (k: keyof ImmigrationRow, label: string, disabled = false) => (
    <div>
      <Label className="text-sm">{label}</Label>
      <Input type="date" className="mt-1" disabled={disabled} value={(row[k] as string) || ""} onChange={(e) => set(k, e.target.value)} />
    </div>
  );

  return (
    <div className="space-y-4">
      <ImmigrationLevelBadge row={row} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dateField("work_permit_applied_at", t("სამუშაო ნებართვაზე შეტანის თარიღი", "Work permit applied"))}
        {dateField("work_permit_received_at", t("სამუშაო ნებართვის მიღების თარიღი", "Work permit received"))}
        <div className="flex items-center gap-2 pt-6 md:col-span-2">
          <Checkbox id="wp_rejected" checked={row.work_permit_rejected} onCheckedChange={(v) => set("work_permit_rejected", !!v)} />
          <Label htmlFor="wp_rejected">{t("სამუშაო ნებართვაზე უარი ეთქვა", "Work permit was rejected")}</Label>
        </div>
        {row.work_permit_rejected && dateField("work_permit_rejected_at", t("უარის თქმის თარიღი", "Rejection date"))}
        {row.work_permit_rejected && dateField("work_permit_reapplied_at", t("ხელმეორედ შეტანის თარიღი", "Reapplication date"))}
        <div className="flex items-center gap-2 pt-6">
          <Checkbox id="res_applied" checked={row.residence_applied} onCheckedChange={(v) => set("residence_applied", !!v)} />
          <Label htmlFor="res_applied">{t("ბინადრობაზე განაცხადი შეტანილია", "Residence application submitted")}</Label>
        </div>
        {dateField("residence_applied_at", t("ბინადრობაზე შეტანის თარიღი", "Residence applied on"), !row.residence_applied)}
        <div className="flex items-center gap-2 pt-6 md:col-span-2">
          <Checkbox id="res_rejected" checked={row.residence_rejected} onCheckedChange={(v) => set("residence_rejected", !!v)} />
          <Label htmlFor="res_rejected">{t("ბინადრობაზე უარი ეთქვა", "Residence permit was rejected")}</Label>
        </div>
        {row.residence_rejected && dateField("residence_rejected_at", t("ბინადრობაზე უარის თქმის თარიღი", "Residence rejection date"))}
        {row.residence_rejected && dateField("residence_reapplied_at", t("ბინადრობაზე ხელმეორედ შეტანის თარიღი", "Residence reapplication date"))}
        <div className="flex items-center gap-2 pt-6">
          <Checkbox id="res_received" checked={row.residence_received} onCheckedChange={(v) => set("residence_received", !!v)} />
          <Label htmlFor="res_received">{t("ბინადრობის ნებართვა მიღებულია", "Residence permit received")}</Label>
        </div>
        {dateField("residence_received_at", t("ბინადრობის მიღების თარიღი", "Residence received on"), !row.residence_received)}
        {dateField("residence_expires_at", t("ბინადრობის ვადის გასვლის თარიღი", "Residence expiry date"))}
      </div>
      <div>
        <Label className="text-sm">{t("შენიშვნა", "Notes")}</Label>
        <Textarea className="mt-1" value={row.notes || ""} onChange={(e) => set("notes", e.target.value)} />
      </div>
      <Button type="button" onClick={save} disabled={saving}>{t("საემიგრაციო მონაცემების შენახვა", "Save immigration data")}</Button>
    </div>
  );
}
