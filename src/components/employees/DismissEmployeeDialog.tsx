import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Archive, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { OFFBOARDING_REASONS, type OffboardingReason } from "@/lib/employeeArchive";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface DismissEmployeeDialogProps {
  employee: { id: string; full_name: string } | null;
  onClose: () => void;
  onCompleted: () => void;
}

export function DismissEmployeeDialog({ employee, onClose, onCompleted }: DismissEmployeeDialogProps) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const navigate = useNavigate();
  const [lastDay, setLastDay] = useState("");
  const [reason, setReason] = useState<OffboardingReason>("resignation");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!employee) return;
    setLastDay(new Date().toISOString().slice(0, 10));
    setReason("resignation");
    setNotes("");
  }, [employee?.id]);

  const submit = async () => {
    if (!employee || !lastDay || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("start_employee_offboarding", {
      _employee_id: employee.id,
      _last_day: lastDay,
      _reason: reason,
      _notes: notes.trim() || null,
      _language: language,
    });
    setBusy(false);
    if (error) {
      toast.error(ka ? "დათხოვნა ვერ გაფორმდა. შეამოწმეთ მონაცემები და სცადეთ თავიდან." : "Dismissal could not be completed. Check the details and try again.");
      return;
    }
    toast.success(ka ? "თანამშრომელი არქივში გადავიდა და გასვლის ამოცანები შეიქმნა" : "Employee archived and offboarding tasks created", {
      action: {
        label: ka ? "ამოცანების ნახვა" : "View tasks",
        onClick: () => navigate("/offboarding"),
      },
    });
    onClose();
    onCompleted();
  };

  return (
    <Dialog open={!!employee} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Archive className="h-5 w-5" />
          </div>
          <DialogTitle>{ka ? "თანამშრომლის დათხოვნა" : "Dismiss employee"}</DialogTitle>
          <DialogDescription>
            {employee?.full_name} · {ka ? "ისტორია, ხელშეკრულებები და დოკუმენტები შენახული დარჩება." : "History, contracts and documents will be preserved."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="dismiss-last-day">{ka ? "ბოლო სამუშაო დღე" : "Last working day"}</Label>
            <Input id="dismiss-last-day" type="date" value={lastDay} onChange={(event) => setLastDay(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>{ka ? "დათხოვნის მიზეზი" : "Reason for dismissal"}</Label>
            <Select value={reason} onValueChange={(value) => setReason(value as OffboardingReason)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {OFFBOARDING_REASONS.map((item) => <SelectItem key={item.value} value={item.value}>{item[language]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dismiss-notes">{ka ? "შენიშვნა (არასავალდებულო)" : "Notes (optional)"}</Label>
            <Textarea id="dismiss-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} rows={3} />
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            {ka
              ? "დადასტურებისას თანამშრომელი დაუყოვნებლივ გადავა არქივში და ავტომატურად შეიქმნება აღჭურვილობის, წვდომების, ცოდნის გადაცემისა და ბოლო ანგარიშსწორების ამოცანები."
              : "Once confirmed, the employee moves to the archive and tasks for equipment, access, handover and final settlement are created automatically."}
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>{ka ? "გაუქმება" : "Cancel"}</Button>
          <Button variant="destructive" onClick={submit} disabled={!lastDay || busy}>
            {busy ? (ka ? "მიმდინარეობს..." : "Processing...") : (ka ? "დათხოვნის დადასტურება" : "Confirm dismissal")}
            {!busy && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
