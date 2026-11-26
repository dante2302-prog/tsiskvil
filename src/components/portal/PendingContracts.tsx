import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileSignature } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { ContractPaperPreview } from "@/components/contracts/ContractPaperPreview";

interface PendingContract {
  id: string; contract_type: string; contract_number: string | null; start_date: string;
  end_date: string | null; position: string; salary: number; terms: string | null; file_url: string | null;
}

export default function PendingContracts({ employeeId }: { employeeId: string }) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const [items, setItems] = useState<PendingContract[]>([]);
  const [open, setOpen] = useState<PendingContract | null>(null);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [empName, setEmpName] = useState("");
  useEffect(() => {
    supabase.from("employees").select("full_name").eq("id", employeeId).maybeSingle()
      .then(({ data }) => setEmpName((data as { full_name?: string } | null)?.full_name || ""));
  }, [employeeId]);

  const load = async () => {
    const { data } = await supabase.from("contracts")
      .select("id,contract_type,contract_number,start_date,end_date,position,salary,terms,file_url")
      .eq("employee_id", employeeId).eq("signature_status", "pending").is("deleted_at", null);
    setItems((data as PendingContract[]) || []);
  };
  useEffect(() => { load(); }, [employeeId]);

  const openFile = async (path: string) => {
    const { data } = await supabase.storage.from("employee-contracts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  };

  const sign = async () => {
    if (!open) return;
    setBusy(true);
    const { error } = await supabase.rpc("sign_my_contract", { _contract_id: open.id, _full_name: name });
    setBusy(false);
    if (error) { toast.error(ka ? "ხელმოწერა ვერ მოხერხდა. სცადეთ თავიდან." : "Signing failed. Please try again."); return; }
    toast.success(ka ? "ხელშეკრულება ხელმოწერილია" : "Contract signed");
    setOpen(null); setName(""); setAgree(false); load();
  };

  if (items.length === 0) return null;
  return (
    <Card className="border-border/50 bg-card/95">
      <CardContent className="p-6 space-y-3">
        <div className="flex items-center gap-2">
          <FileSignature className="h-5 w-5 text-primary" />
          <h3 className="font-display text-lg font-semibold">{ka ? "ხელმოსაწერი ხელშეკრულებები" : "Contracts to sign"}</h3>
        </div>
        {items.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
            <div className="text-sm">
              <p className="font-medium">{c.position}{c.contract_number ? ` · № ${c.contract_number}` : ""}</p>
              <p className="text-muted-foreground">{c.start_date}{c.end_date ? ` – ${c.end_date}` : ""}</p>
            </div>
            <Button size="sm" onClick={() => setOpen(c)}>{ka ? "გაცნობა და ხელმოწერა" : "Review & sign"}</Button>
          </div>
        ))}
      </CardContent>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{ka ? "ხელშეკრულების ხელმოწერა" : "Sign contract"}</DialogTitle></DialogHeader>
          {open && (
            <div className="space-y-3 text-sm">
              <p><b>{ka ? "პოზიცია" : "Position"}:</b> {open.position}</p>
              <p><b>{ka ? "ხელფასი" : "Salary"}:</b> {open.salary} ₾</p>
              <p><b>{ka ? "პერიოდი" : "Period"}:</b> {open.start_date}{open.end_date ? ` – ${open.end_date}` : ""}</p>
              {open.terms && <ContractPaperPreview text={open.terms} signature={{ employeeName: empName }} />}
              {open.file_url && <Button variant="outline" size="sm" onClick={() => openFile(open.file_url!)}>{ka ? "დოკუმენტის ნახვა" : "View document"}</Button>}
              <Input placeholder={ka ? "სახელი და გვარი" : "Full name"} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              <label className="flex items-start gap-2">
                <Checkbox checked={agree} onCheckedChange={(v) => setAgree(v === true)} />
                <span>{ka ? "გავეცანი და ვეთანხმები ხელშეკრულების პირობებს" : "I have read and agree to the contract terms"}</span>
              </label>
            </div>
          )}
          <DialogFooter>
            <Button disabled={!agree || name.trim().length < 3 || busy} onClick={sign}>{ka ? "ხელმოწერა" : "Sign"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
