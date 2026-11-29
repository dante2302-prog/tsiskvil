import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Building2, FileSignature, User } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { ContractPaperPreview } from "@/components/contracts/ContractPaperPreview";
import { canSignAsEmployee, canSignAsEmployer } from "@/lib/contractWorkflow";

interface PendingContract {
  id: string;
  employee_id: string;
  employer_signer_employee_id: string | null;
  signature_status: string;
  contract_type: string;
  contract_number: string | null;
  start_date: string;
  end_date: string | null;
  position: string;
  salary: number;
  terms: string | null;
  file_url: string | null;
  employer_signed_at: string | null;
  employer_signed_by_name: string | null;
  employee: { full_name: string } | null;
}

const CONTRACT_COLUMNS = "id,employee_id,employer_signer_employee_id,signature_status,contract_type,contract_number,start_date,end_date,position,salary,terms,file_url,employer_signed_at,employer_signed_by_name,employee:employees!contracts_employee_id_fkey(full_name)";

export default function PendingContracts({ employeeId }: { employeeId: string }) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const [items, setItems] = useState<PendingContract[]>([]);
  const [open, setOpen] = useState<PendingContract | null>(null);
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ownName, setOwnName] = useState("");

  useEffect(() => {
    supabase.from("employees").select("full_name").eq("id", employeeId).maybeSingle()
      .then(({ data }) => setOwnName(data?.full_name || ""));
  }, [employeeId]);

  const load = async () => {
    const [employeeResult, employerResult] = await Promise.all([
      supabase.from("contracts").select(CONTRACT_COLUMNS)
        .eq("employee_id", employeeId).eq("signature_status", "awaiting_employee").is("deleted_at", null),
      supabase.from("contracts").select(CONTRACT_COLUMNS)
        .eq("employer_signer_employee_id", employeeId).eq("signature_status", "awaiting_employer").is("deleted_at", null),
    ]);
    if (employeeResult.error || employerResult.error) {
      toast.error(ka ? "ხელმოსაწერი ხელშეკრულებები ვერ ჩაიტვირთა" : "Could not load contracts to sign");
      return;
    }
    const combined = [...(employerResult.data || []), ...(employeeResult.data || [])] as unknown as PendingContract[];
    setItems(combined);
  };

  useEffect(() => { load(); }, [employeeId]);

  const openFile = async (path: string) => {
    const { data } = await supabase.storage.from("employee-contracts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  };

  const review = (contract: PendingContract) => {
    setOpen(contract);
    setName(ownName);
    setAgree(false);
  };

  const sign = async () => {
    if (!open) return;
    setBusy(true);
    const employerStage = canSignAsEmployer(open, employeeId);
    const { error } = employerStage
      ? await supabase.rpc("sign_employer_contract", { _contract_id: open.id, _full_name: name })
      : await supabase.rpc("sign_my_contract", { _contract_id: open.id, _full_name: name });
    setBusy(false);
    if (error) {
      toast.error(ka ? "ხელმოწერა ვერ მოხერხდა. სცადეთ თავიდან." : "Signing failed. Please try again.");
      return;
    }
    toast.success(employerStage
      ? (ka ? "დამსაქმებლის ხელმოწერა დაფიქსირდა; ახლა თანამშრომელი მოაწერს ხელს" : "Employer signature recorded; the employee can now sign")
      : (ka ? "ხელშეკრულება ორმხრივად ხელმოწერილია" : "Contract is now signed by both parties"));
    setOpen(null);
    setName("");
    setAgree(false);
    load();
  };

  if (items.length === 0) return null;
  return (
    <Card className="border-border/50 bg-card/95">
      <CardContent className="space-y-3 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <FileSignature className="h-5 w-5 text-primary" />
          <h3 className="font-display text-lg font-semibold">{ka ? "ხელმოსაწერი ხელშეკრულებები" : "Contracts to sign"}</h3>
          <Badge variant="secondary">{items.length}</Badge>
        </div>
        {items.map((contract) => {
          const employerStage = canSignAsEmployer(contract, employeeId);
          return (
            <div key={contract.id} className="flex flex-col gap-3 rounded-xl border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="gap-1">
                    {employerStage ? <Building2 className="h-3 w-3" /> : <User className="h-3 w-3" />}
                    {employerStage ? (ka ? "დამსაქმებლის ხელმოწერა" : "Employer signature") : (ka ? "თანამშრომლის ხელმოწერა" : "Employee signature")}
                  </Badge>
                </div>
                <p className="break-words font-medium">
                  {contract.employee?.full_name ? `${contract.employee.full_name} · ` : ""}{contract.position}{contract.contract_number ? ` · № ${contract.contract_number}` : ""}
                </p>
                <p className="text-muted-foreground">{contract.start_date}{contract.end_date ? ` – ${contract.end_date}` : ""}</p>
              </div>
              <Button size="sm" className="shrink-0" onClick={() => review(contract)}>{ka ? "გაცნობა და ხელმოწერა" : "Review & sign"}</Button>
            </div>
          );
        })}
      </CardContent>
      <Dialog open={!!open} onOpenChange={(visible) => !visible && !busy && setOpen(null)}>
        <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{open && canSignAsEmployer(open, employeeId)
              ? (ka ? "დამსაქმებლის ხელმოწერა" : "Employer signature")
              : (ka ? "თანამშრომლის ხელმოწერა" : "Employee signature")}</DialogTitle>
          </DialogHeader>
          {open && (
            <div className="space-y-3 text-sm">
              <p><b>{ka ? "თანამშრომელი" : "Employee"}:</b> {open.employee?.full_name || "—"}</p>
              <p><b>{ka ? "პოზიცია" : "Position"}:</b> {open.position}</p>
              <p><b>{ka ? "ხელფასი" : "Salary"}:</b> {open.salary} ₾</p>
              <p><b>{ka ? "პერიოდი" : "Period"}:</b> {open.start_date}{open.end_date ? ` – ${open.end_date}` : ""}</p>
              {open.terms && (
                <ContractPaperPreview text={open.terms} signature={{
                  employeeName: open.employee?.full_name,
                  employerSignedAt: open.employer_signed_at,
                  employerSignedByName: open.employer_signed_by_name,
                }} />
              )}
              {open.file_url && <Button variant="outline" size="sm" onClick={() => openFile(open.file_url!)}>{ka ? "დოკუმენტის ნახვა" : "View document"}</Button>}
              <div className="space-y-2 pt-2">
                <label className="text-sm font-medium" htmlFor="contract-signer-name">{ka ? "ხელმომწერის სახელი და გვარი" : "Signer full name"}</label>
                <Input id="contract-signer-name" placeholder={ka ? "სახელი და გვარი" : "Full name"} value={name} onChange={(event) => setName(event.target.value)} maxLength={120} />
              </div>
              <label className="flex items-start gap-2">
                <Checkbox checked={agree} onCheckedChange={(value) => setAgree(value === true)} />
                <span>{ka ? "გავეცანი და ვეთანხმები ხელშეკრულების პირობებს; ვადასტურებ ჩემს ელექტრონულ ხელმოწერას" : "I have read and agree to the contract terms and confirm my electronic signature"}</span>
              </label>
            </div>
          )}
          <DialogFooter>
            <Button disabled={!agree || name.trim().length < 3 || busy} onClick={sign}>
              {busy ? (ka ? "ინახება..." : "Saving...") : (ka ? "ხელმოწერა" : "Sign")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
