import { useState } from "react";
import { Check, X, Loader2, Users } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { buildAcknowledgments, minutesSince, type Decision, type StillInOfficeRow } from "@/lib/teamPresence";
import { cn } from "@/lib/utils";

const TEXT = {
  ka: {
    title: "თქვენი თანამშრომლები ჯერ კიდევ ოფისში არიან",
    subtitle: "მონიშნეთ სათითაოდ, ეთანხმებით თუ არა მათ ზეგანაკვეთურს. ეს ინფორმაციულია და გასვლას არ ბლოკავს.",
    checkIn: "შესვლა", shiftEnd: "გრაფიკის დასრულება", inOffice: "ოფისშია", h: "სთ", m: "წთ", none: "გრაფიკი არ არის",
    agree: "ვეთანხმები ზეგანაკვეთურს", disagree: "არ ვეთანხმები",
    confirm: "დადასტურება და გასვლა", skip: "გასვლა პასუხის გარეშე", cancel: "დარჩენა სისტემაში",
  },
  en: {
    title: "Your team members are still in the office",
    subtitle: "Mark for each person whether you agree to their overtime. This is informational and doesn't block sign-out.",
    checkIn: "Check-in", shiftEnd: "Shift ends", inOffice: "In office", h: "h", m: "min", none: "No shift",
    agree: "Agree to overtime", disagree: "Disagree",
    confirm: "Confirm and sign out", skip: "Sign out without answering", cancel: "Stay signed in",
  },
} as const;

interface Props {
  open: boolean;
  rows: StillInOfficeRow[];
  onCancel: () => void;
  onDone: () => void;
}

export function TeamPresenceLogoutDialog({ open, rows, onCancel, onDone }: Props) {
  const { language } = useLanguage();
  const t = TEXT[language === "en" ? "en" : "ka"];
  const [decisions, setDecisions] = useState<Record<string, Decision | undefined>>({});
  const [saving, setSaving] = useState(false);

  const confirm = async () => {
    const payload = buildAcknowledgments(rows, decisions);
    if (payload.length) {
      setSaving(true);
      // Informational: a failed save never blocks sign-out.
      await supabase
        .from("overtime_presence_acknowledgments")
        .upsert(payload, { onConflict: "employee_id,work_date,manager_user_id" })
        .then(() => undefined, () => undefined);
      setSaving(false);
    }
    onDone();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" />{t.title}</DialogTitle>
          <DialogDescription>{t.subtitle}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {rows.map((r) => {
            const mins = minutesSince(r.check_in);
            const d = decisions[r.employee_id];
            return (
              <div key={r.employee_id} className="rounded-lg border border-border p-3 space-y-2">
                <div className="font-medium">{r.full_name}</div>
                <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4">
                  <span>{t.checkIn}: {r.check_in?.slice(0, 5)}</span>
                  <span>{t.shiftEnd}: {r.shift_end ? r.shift_end.slice(0, 5) : t.none}</span>
                  <span>{t.inOffice}: {Math.floor(mins / 60)} {t.h} {mins % 60} {t.m}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant={d === "agree" ? "default" : "outline"}
                    onClick={() => setDecisions((p) => ({ ...p, [r.employee_id]: "agree" }))}>
                    <Check className="h-4 w-4 mr-1" />{t.agree}
                  </Button>
                  <Button size="sm" variant={d === "disagree" ? "destructive" : "outline"}
                    className={cn(d === "disagree" && "text-destructive-foreground")}
                    onClick={() => setDecisions((p) => ({ ...p, [r.employee_id]: "disagree" }))}>
                    <X className="h-4 w-4 mr-1" />{t.disagree}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:justify-end pt-2">
          <Button variant="ghost" onClick={onCancel} disabled={saving}>{t.cancel}</Button>
          <Button variant="outline" onClick={onDone} disabled={saving}>{t.skip}</Button>
          <Button onClick={confirm} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}{t.confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
