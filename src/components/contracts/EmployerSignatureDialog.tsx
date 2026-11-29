import { useEffect, useState } from "react";
import { PenTool } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ContractTarget {
  id: string;
  contract_number: string | null;
}

interface Signer {
  id: string;
  full_name: string;
  position: string;
}

export function EmployerSignatureDialog({ contract, employeeId, employeeName, onClose, onSent }: {
  contract: ContractTarget | null;
  employeeId: string;
  employeeName: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const [signers, setSigners] = useState<Signer[]>([]);
  const [selectedSigner, setSelectedSigner] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!contract) return;
    setSelectedSigner("");
    setLoading(true);
    supabase.from("employees")
      .select("id,full_name,position,user_id")
      .eq("status", "active")
      .is("deleted_at", null)
      .not("user_id", "is", null)
      .neq("id", employeeId)
      .order("full_name")
      .then(({ data, error }) => {
        setLoading(false);
        if (error) {
          toast.error(ka ? "ხელმომწერების სია ვერ ჩაიტვირთა" : "Could not load signers");
          return;
        }
        setSigners((data || []) as Signer[]);
      });
  }, [contract?.id, employeeId]);

  const submit = async () => {
    if (!contract || !selectedSigner || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("send_contract_for_signature", {
      _contract_id: contract.id,
      _employer_employee_id: selectedSigner,
    });
    setBusy(false);
    if (error) {
      toast.error(ka ? "ხელმოსაწერად გაგზავნა ვერ მოხერხდა. სცადეთ თავიდან." : "Could not send for signature. Please try again.");
      return;
    }
    toast.success(ka ? "ხელშეკრულება დირექტორს გამოეგზავნა" : "Contract sent to the director");
    onClose();
    onSent();
  };

  return (
    <Dialog open={!!contract} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PenTool className="h-5 w-5" />
          </div>
          <DialogTitle>{ka ? "გაგზავნა დირექტორის ხელმოსაწერად" : "Send for director signature"}</DialogTitle>
          <DialogDescription>
            {employeeName}{contract?.contract_number ? ` · № ${contract.contract_number}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{ka ? "დამსაქმებლის ხელმომწერი" : "Employer signer"}</Label>
            <Select value={selectedSigner} onValueChange={setSelectedSigner} disabled={loading || signers.length === 0}>
              <SelectTrigger>
                <SelectValue placeholder={loading ? (ka ? "იტვირთება..." : "Loading...") : (ka ? "აირჩიეთ დირექტორი" : "Select director")} />
              </SelectTrigger>
              <SelectContent>
                {signers.map((signer) => (
                  <SelectItem key={signer.id} value={signer.id}>{signer.full_name} · {signer.position}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!loading && signers.length === 0 && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-muted-foreground">
              {ka ? "ხელმომწერად მხოლოდ პორტალთან დაკავშირებული აქტიური თანამშრომლის არჩევა შეიძლება." : "Only active employees with portal access can be selected as signers."}
            </p>
          )}
          <ol className="space-y-2 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <li>1. {ka ? "არჩეული დირექტორი გაეცნობა და მოაწერს ხელს თავის პორტალში." : "The selected director reviews and signs in their portal."}</li>
            <li>2. {ka ? "შემდეგ ხელშეკრულება გამოუჩნდება თანამშრომელს." : "The contract then becomes available to the employee."}</li>
            <li>3. {ka ? "თანამშრომლის ხელმოწერის შემდეგ დოკუმენტი ორმხრივად ხელმოწერილი გახდება." : "After the employee signs, the document becomes fully signed."}</li>
          </ol>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>{ka ? "გაუქმება" : "Cancel"}</Button>
          <Button onClick={submit} disabled={!selectedSigner || busy}>
            <PenTool className="mr-2 h-4 w-4" />
            {busy ? (ka ? "იგზავნება..." : "Sending...") : (ka ? "გაგზავნა" : "Send")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
