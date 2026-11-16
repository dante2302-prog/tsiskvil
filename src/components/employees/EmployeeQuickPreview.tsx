import { useNavigate } from "react-router-dom";
import { Mail, Phone, Copy, Building2, Briefcase, CalendarDays, ArrowRight } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";

export interface QuickPreviewEmployee {
  id: string; full_name: string; position: string; department: string | null; email: string;
  phone: string | null; avatar_url: string | null; status: string; hire_date: string | null;
}

export function EmployeeQuickPreview({ employee, onClose }: { employee: QuickPreviewEmployee | null; onClose: () => void }) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const navigate = useNavigate();
  const e = employee;
  const copy = (v: string) => { navigator.clipboard.writeText(v); toast.success(ka ? "დაკოპირდა" : "Copied"); };
  const tenure = e?.hire_date ? Math.max(0, Math.floor((Date.now() - new Date(e.hire_date).getTime()) / (30.44 * 864e5))) : null;
  const rows = e ? [
    { icon: Mail, label: ka ? "ელ-ფოსტა" : "Email", value: e.email },
    { icon: Phone, label: ka ? "ტელეფონი" : "Phone", value: e.phone },
    { icon: Building2, label: ka ? "დეპარტამენტი" : "Department", value: e.department },
    { icon: Briefcase, label: ka ? "პოზიცია" : "Position", value: e.position },
    { icon: CalendarDays, label: ka ? "დაწყების თარიღი" : "Hire date", value: e.hire_date },
  ] : [];
  return (
    <Sheet open={!!e} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        {e && (<>
          <SheetHeader className="items-center text-center space-y-3 pt-4">
            <Avatar className="h-24 w-24 rounded-3xl ring-4 ring-primary/15">
              <AvatarImage src={e.avatar_url || ""} alt={e.full_name} className="object-cover" />
              <AvatarFallback className="rounded-3xl bg-primary/10 text-primary text-2xl font-bold">
                {e.full_name.split(" ").map((n) => n[0]).join("")}
              </AvatarFallback>
            </Avatar>
            <SheetTitle className="text-xl">{e.full_name}</SheetTitle>
            <SheetDescription>{e.position}</SheetDescription>
            <div className="flex gap-2 justify-center">
              <Badge variant={e.status === "active" ? "default" : "secondary"}>
                {e.status === "active" ? (ka ? "აქტიური" : "Active") : (ka ? "არააქტიური" : "Inactive")}
              </Badge>
              {tenure !== null && <Badge variant="outline">{tenure} {ka ? "თვე კომპანიაში" : "months tenure"}</Badge>}
            </div>
          </SheetHeader>
          <div className="mt-6 divide-y rounded-2xl border">
            {rows.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 p-3">
                <Icon className="h-4 w-4 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-sm font-medium truncate">{value || "—"}</p>
                </div>
                {value && (label.includes("@") || Icon === Mail || Icon === Phone) && (
                  <Button size="icon" variant="ghost" aria-label={ka ? "კოპირება" : "Copy"} onClick={() => copy(value)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2">
            {e.email && <Button variant="outline" asChild><a href={`mailto:${e.email}`}><Mail className="h-4 w-4 mr-2" />{ka ? "მიწერა" : "Email"}</a></Button>}
            {e.phone && <Button variant="outline" asChild><a href={`tel:${e.phone}`}><Phone className="h-4 w-4 mr-2" />{ka ? "დარეკვა" : "Call"}</a></Button>}
            <Button className="col-span-2" onClick={() => navigate(`/employees/${e.id}`)}>
              {ka ? "სრული პროფილი" : "Full profile"}<ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </>)}
      </SheetContent>
    </Sheet>
  );
}
