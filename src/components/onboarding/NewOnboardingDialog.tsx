import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

interface Props { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void; }

const addDays = (d: string, n: number) => {
  const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + n);
  return x.toISOString().slice(0, 10);
};

export function NewOnboardingDialog({ open, onOpenChange, onCreated }: Props) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const ka = language === "ka";
  const [employees, setEmployees] = useState<{ id: string; full_name: string }[]>([]);
  const [templates, setTemplates] = useState<{ id: string; name: string; duration_days: number | null }[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const [end, setEnd] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    supabase.from("employees").select("id, full_name").eq("status", "active").order("full_name")
      .then(({ data }) => setEmployees(data ?? []));
    supabase.from("onboarding_templates").select("id, name, duration_days").eq("is_active", true).order("name")
      .then(({ data }) => setTemplates(data ?? []));
  }, [open]);

  useEffect(() => {
    const t = templates.find((x) => x.id === templateId);
    if (t && start) setEnd(addDays(start, t.duration_days ?? 30));
  }, [templateId, start, templates]);

  const submit = async () => {
    if (!employeeId || !start) { toast.error(ka ? "აირჩიეთ თანამშრომელი და თარიღი" : "Select employee and date"); return; }
    setSaving(true);
    try {
      const { data: ob, error } = await supabase.from("employee_onboarding").insert({
        employee_id: employeeId, template_id: templateId || null, start_date: start,
        expected_completion_date: end || null, status: "in_progress", progress_percentage: 0, created_by: user?.id,
      }).select("id").single();
      if (error) throw error;
      if (templateId) {
        const { data: tasks } = await supabase.from("onboarding_tasks").select("id, due_days").eq("template_id", templateId);
        if (tasks?.length) {
          const { error: e2 } = await supabase.from("onboarding_task_completion").insert(tasks.map((t) => ({
            onboarding_id: ob.id, task_id: t.id, employee_id: employeeId, status: "pending", due_date: addDays(start, t.due_days),
          })));
          if (e2) throw e2;
        }
      }
      toast.success(ka ? "ონბორდინგი დაიწყო" : "Onboarding started");
      onOpenChange(false); setEmployeeId(""); setTemplateId(""); onCreated();
    } catch {
      toast.error(ka ? "ონბორდინგის შექმნა ვერ მოხერხდა" : "Could not create onboarding");
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{ka ? "ახალი ონბორდინგი" : "New Onboarding"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{ka ? "თანამშრომელი" : "Employee"}</Label>
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger><SelectValue placeholder={ka ? "აირჩიეთ" : "Select"} /></SelectTrigger>
              <SelectContent>{employees.map((e) => <SelectItem key={e.id} value={e.id}>{e.full_name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{ka ? "შაბლონი" : "Template"}</Label>
            <Select value={templateId} onValueChange={setTemplateId}>
              <SelectTrigger><SelectValue placeholder={templates.length ? (ka ? "აირჩიეთ" : "Select") : (ka ? "შაბლონები არ არის" : "No templates")} /></SelectTrigger>
              <SelectContent>{templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>{ka ? "დაწყება" : "Start"}</Label><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
            <div className="space-y-2"><Label>{ka ? "დასრულება" : "End"}</Label><Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{ka ? "გაუქმება" : "Cancel"}</Button>
          <Button onClick={submit} disabled={saving}>{saving ? (ka ? "ინახება..." : "Saving...") : (ka ? "დაწყება" : "Start")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
