import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { Briefcase, Building2, CalendarDays, Copy, Mail, Phone, Star } from "lucide-react";
import { toast } from "sonner";

interface HeroEmployee {
  full_name: string;
  email: string;
  phone: string | null;
  position: string;
  department: string | null;
  avatar_url?: string | null;
  status: string;
  hire_date: string;
}

interface EmployeeProfileHeroProps {
  employee: HeroEmployee;
  branchName?: string | null;
  canViewContacts: boolean;
  canViewEvaluations: boolean;
  onOpenEvaluations: () => void;
}

function getTenure(hireDate: string, language: "ka" | "en") {
  const start = new Date(`${hireDate}T00:00:00`);
  const now = new Date();
  if (Number.isNaN(start.getTime()) || start > now) return null;

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (language === "en") {
    const parts = [];
    if (years) parts.push(`${years} yr`);
    if (months) parts.push(`${months} mo`);
    if (!years) parts.push(`${days} days`);
    return parts.join(" ") || "Today";
  }

  const parts = [];
  if (years) parts.push(`${years} წელი`);
  if (months) parts.push(`${months} თვე`);
  if (!years) parts.push(`${days} დღე`);
  return parts.join(" და ") || "დღეს";
}

export function EmployeeProfileHero({
  employee,
  branchName,
  canViewContacts,
  canViewEvaluations,
  onOpenEvaluations,
}: EmployeeProfileHeroProps) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const tr = (georgian: string, english: string) => (ka ? georgian : english);
  const tenure = getTenure(employee.hire_date, language);
  const initials = employee.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const hireDate = new Date(`${employee.hire_date}T00:00:00`);
  const georgianMonths = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
  const formattedHireDate = Number.isNaN(hireDate.getTime())
    ? employee.hire_date
    : ka
      ? `${hireDate.getDate()} ${georgianMonths[hireDate.getMonth()]} ${hireDate.getFullYear()}`
      : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(hireDate);

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(tr("დაკოპირდა", "Copied"));
    } catch {
      toast.error(tr("კოპირება ვერ მოხერხდა", "Could not copy"));
    }
  };

  return (
    <section className="portal-hero relative overflow-hidden rounded-[1.75rem] border border-hero/15 p-5 text-hero shadow-xl sm:p-7" aria-labelledby="employee-profile-name">
      <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-accent/15 blur-3xl" />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar className="h-24 w-24 rounded-[1.75rem] border border-hero/20 bg-hero/10 shadow-2xl sm:h-28 sm:w-28">
            <AvatarImage src={employee.avatar_url || ""} alt={employee.full_name} className="rounded-[1.75rem] object-cover" />
            <AvatarFallback className="rounded-[1.75rem] bg-hero/10 font-display text-3xl font-semibold text-hero">
              {initials || "T"}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <h1 id="employee-profile-name" className="min-w-0 font-display text-3xl font-semibold tracking-tight text-hero sm:text-4xl">
                {employee.full_name}
              </h1>
              <StatusBadge
                status={employee.status}
                label={employee.status === "active" ? tr("აქტიური", "Active") : tr("არააქტიური", "Inactive")}
                pulse={false}
                className="bg-hero/10 text-hero ring-hero/20 [&_span]:bg-hero"
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-hero-muted">
              <span className="inline-flex min-w-0 items-center gap-2"><Briefcase className="h-4 w-4 shrink-0 text-hero" />{employee.position}</span>
              {employee.department && <span className="inline-flex min-w-0 items-center gap-2"><Building2 className="h-4 w-4 shrink-0 text-hero" />{employee.department}</span>}
              {branchName && <span className="inline-flex min-w-0 items-center gap-2 rounded-full border border-hero/15 bg-hero/5 px-3 py-1">{branchName}</span>}
            </div>
          </div>
        </div>

        {canViewEvaluations && (
          <Button
            type="button"
            variant="outline"
            onClick={onOpenEvaluations}
            className="w-fit border-hero/20 bg-hero/10 text-hero hover:bg-hero/20 hover:text-hero"
          >
            <Star className="h-4 w-4" />
            {tr("შეფასებები", "Evaluations")}
          </Button>
        )}
      </div>

      <div className="relative mt-6 flex flex-col gap-4 border-t border-hero/15 pt-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <div className="flex items-center gap-2 text-hero-muted">
            <CalendarDays className="h-4 w-4 text-hero" />
            <span>{tr("გუნდში", "Joined")}: <strong className="font-medium text-hero">{formattedHireDate}</strong></span>
          </div>
          {tenure && (
            <div className="flex items-center gap-2 text-hero-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span>{tr("სტაჟი", "Tenure")}: <strong className="font-medium text-hero">{tenure}</strong></span>
            </div>
          )}
        </div>

        {canViewContacts && (
          <div className="flex flex-wrap gap-2">
            {employee.email && (
              <div className="flex items-center rounded-xl border border-hero/15 bg-hero/5">
                <Button asChild variant="ghost" size="sm" className="max-w-[240px] text-hero hover:bg-hero/10 hover:text-hero">
                  <a href={`mailto:${employee.email}`} className="min-w-0"><Mail /><span className="truncate">{employee.email}</span></a>
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-hero-muted hover:bg-hero/10 hover:text-hero" onClick={() => copyValue(employee.email)} aria-label={tr("ელფოსტის კოპირება", "Copy email")}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            {employee.phone && (
              <div className="flex items-center rounded-xl border border-hero/15 bg-hero/5">
                <Button asChild variant="ghost" size="sm" className="text-hero hover:bg-hero/10 hover:text-hero">
                  <a href={`tel:${employee.phone}`}><Phone />{employee.phone}</a>
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-hero-muted hover:bg-hero/10 hover:text-hero" onClick={() => copyValue(employee.phone!)} aria-label={tr("ტელეფონის კოპირება", "Copy phone")}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
