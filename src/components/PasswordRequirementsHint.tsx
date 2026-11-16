import { Check, X } from "lucide-react";
import { PASSWORD_REQUIREMENTS } from "@/lib/passwordValidation";

export function PasswordRequirementsHint({ password }: { password: string }) {
  return (
    <ul className="space-y-1 text-xs" aria-live="polite">
      {PASSWORD_REQUIREMENTS.map((r) => {
        const ok = r.test(password);
        return (
          <li key={r.id} className={`flex items-center gap-1.5 ${ok ? "text-primary" : "text-muted-foreground"}`}>
            {ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3 text-destructive" />}
            {r.label}
          </li>
        );
      })}
    </ul>
  );
}
