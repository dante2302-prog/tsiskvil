import { useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useEncryptedData } from "@/hooks/useEncryptedData";
import { SENSITIVE_FIELDS, type SensitiveField } from "@/lib/encryption";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { Lock, Unlock, Eye, EyeOff, ShieldCheck, AlertCircle, Phone, Mail, MapPin, CreditCard, Banknote, UserRound, Copy } from "lucide-react";
import { toast } from "sonner";

interface SensitiveDataViewerProps {
  employeeId: string;
  employeeName?: string;
  rawData?: {
    personal_id?: string;
    phone?: string;
    email?: string;
    address?: string;
    salary?: number;
    bank_account?: string;
    bonus?: number;
    pension_amount?: number;
  };
  className?: string;
  children?: ReactNode;
}

const FIELD_ICONS: Record<SensitiveField, typeof UserRound> = {
  personal_id: UserRound,
  phone: Phone,
  email: Mail,
  address: MapPin,
  salary: Banknote,
  bank_account: CreditCard,
  bonus: Banknote,
  pension_amount: Banknote,
};

export function SensitiveDataViewer({ employeeId, rawData, className, children }: SensitiveDataViewerProps) {
  const { language } = useLanguage();
  const [showValues, setShowValues] = useState(false);
  const ka = language === "ka";
  const tr = (georgian: string, english: string) => (ka ? georgian : english);
  const labels: Record<SensitiveField, string> = {
    personal_id: tr("პირადი ნომერი", "Personal ID"),
    phone: tr("ტელეფონი", "Phone"),
    email: tr("ელფოსტა", "Email"),
    address: tr("მისამართი", "Address"),
    salary: tr("ხელფასი", "Salary"),
    bank_account: tr("საბანკო ანგარიში", "Bank account"),
    bonus: tr("ბონუსი", "Bonus"),
    pension_amount: tr("საპენსიო შენატანი", "Pension contribution"),
  };
  const {
    isDecrypting,
    isDecrypted,
    canDecrypt,
    decryptData,
    getMaskedValue,
    getDisplayValue,
  } = useEncryptedData({ employeeId });

  const handleToggleVisibility = async () => {
    if (!isDecrypted && canDecrypt) {
      await decryptData();
      setShowValues(true);
    } else {
      setShowValues(!showValues);
    }
  };

  const copyBankAccount = async () => {
    try {
      await navigator.clipboard.writeText(getDisplayValue("bank_account"));
      toast.success(tr("საბანკო ანგარიში დაკოპირდა", "Bank account copied"));
    } catch {
      toast.error(tr("კოპირება ვერ მოხერხდა", "Could not copy"));
    }
  };

  return (
    <Card className={cn("border-border/70 shadow-sm", className)}>
      <CardHeader className="flex flex-col gap-4 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck className="h-5 w-5" /></span>
          <div className="min-w-0">
            <CardTitle className="text-base font-semibold">{tr("ფინანსები და მგრძნობიარე მონაცემები", "Finance & sensitive data")}</CardTitle>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant={canDecrypt ? "default" : "secondary"} className="gap-1">
                {canDecrypt ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                {canDecrypt ? "Admin" : tr("შეზღუდული წვდომა", "Restricted access")}
              </Badge>
              <span className="text-xs text-muted-foreground">AES-256-GCM</span>
            </div>
          </div>
        </div>
        {canDecrypt && (
          <Button variant="outline" size="sm" className="w-full" onClick={handleToggleVisibility} disabled={isDecrypting}>
            {isDecrypting ? <Lock className="animate-pulse" /> : showValues && isDecrypted ? <EyeOff /> : <Eye />}
            {isDecrypting ? tr("იშიფრება...", "Decrypting...") : showValues && isDecrypted ? tr("დამალვა", "Hide") : tr("გაშიფვრა", "Reveal")}
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {!canDecrypt && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-warning/20 bg-warning/5 p-3 text-warning">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-xs leading-relaxed">{tr("მხოლოდ ადმინისტრატორს შეუძლია სრული მონაცემების ნახვა.", "Only administrators can reveal full values.")}</p>
          </div>
        )}

        <div className="space-y-2">
          {SENSITIVE_FIELDS.map((field) => {
            const Icon = FIELD_ICONS[field];
            const rawValue = rawData?.[field];
            return (
              <div key={field} className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{labels[field]}</span>
                </div>
                {isDecrypting ? (
                  <Skeleton className="h-5 w-24" />
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <p className="max-w-[60%] break-all text-right font-mono text-sm tabular-nums [overflow-wrap:anywhere]">
                        {showValues && isDecrypted ? getDisplayValue(field) : getMaskedValue(field, rawValue)}
                      </p>
                    </TooltipTrigger>
                    {!canDecrypt && <TooltipContent><p>{tr("მონაცემები დაშიფრულია", "Data is encrypted")}</p></TooltipContent>}
                  </Tooltip>
                )}
                {field === "bank_account" && showValues && isDecrypted && getDisplayValue(field) !== "-" && (
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={copyBankAccount} aria-label={tr("საბანკო ანგარიშის კოპირება", "Copy bank account")}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        {children}

        <div className="mt-4 flex items-start gap-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{tr("წვდომა ფიქსირდება უსაფრთხოების ჟურნალში.", "Access is recorded in the security audit log.")}</p>
        </div>
      </CardContent>
    </Card>
  );
}
