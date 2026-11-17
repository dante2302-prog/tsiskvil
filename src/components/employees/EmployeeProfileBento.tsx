import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { SensitiveDataViewer } from "@/components/employees/SensitiveDataViewer";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { calculateProfileCompletion } from "@/lib/profileCompletion";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Check,
  Clock3,
  FileText,
  GraduationCap,
  History,
  MapPin,
  Phone,
  Umbrella,
  UserRound,
} from "lucide-react";

interface ProfileEmployee {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  position: string;
  department: string | null;
  salary: number | null;
  hire_date: string;
  status: string;
  work_schedule_id?: string | null;
  custom_start_time?: string | null;
  custom_end_time?: string | null;
  is_pension_payer?: boolean | null;
  actual_address?: string | null;
  legal_address?: string | null;
  education?: string | null;
  education_level?: string | null;
  previous_experience?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  emergency_contact_relation?: string | null;
  bank_account_number?: string | null;
  bank_name?: string | null;
  tax_benefits?: string | null;
  personal_id_number?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  avatar_url?: string | null;
}

interface ScheduleTemplate {
  name: string;
  description: string | null;
  schedule_type: string;
  start_time: string | null;
  end_time: string | null;
  weekly_hours: number;
  break_duration: number;
  no_break: boolean;
  work_days?: string[] | null;
}

interface Contract {
  id: string;
  contract_type: string;
  contract_number: string | null;
  start_date: string;
  end_date: string | null;
  position: string;
  status: string;
  file_url?: string | null;
}

interface HistoryItem {
  id: string;
  change_type: string;
  previous_position: string | null;
  new_position: string | null;
  previous_department: string | null;
  new_department: string | null;
  effective_date: string;
  reason: string | null;
  status?: string | null;
}

interface EmployeeProfileBentoProps {
  employee: ProfileEmployee;
  scheduleTemplate: ScheduleTemplate | null;
  contracts: Contract[];
  history: HistoryItem[];
  onOpenContracts: () => void;
  onOpenHistory: () => void;
}

const WEEK_DAYS: Record<string, { ka: string; en: string }> = {
  monday: { ka: "ორშ", en: "Mon" }, tuesday: { ka: "სამ", en: "Tue" }, wednesday: { ka: "ოთხ", en: "Wed" },
  thursday: { ka: "ხუთ", en: "Thu" }, friday: { ka: "პარ", en: "Fri" }, saturday: { ka: "შაბ", en: "Sat" }, sunday: { ka: "კვი", en: "Sun" },
  ორშაბათი: { ka: "ორშ", en: "Mon" }, სამშაბათი: { ka: "სამ", en: "Tue" }, ოთხშაბათი: { ka: "ოთხ", en: "Wed" },
  ხუთშაბათი: { ka: "ხუთ", en: "Thu" }, პარასკევი: { ka: "პარ", en: "Fri" }, შაბათი: { ka: "შაბ", en: "Sat" }, კვირა: { ka: "კვი", en: "Sun" },
};

const CONTRACT_TYPES: Record<string, { ka: string; en: string }> = {
  permanent: { ka: "უვადო შრომითი", en: "Permanent" }, fixed_term: { ka: "ვადიანი", en: "Fixed term" },
  probation: { ka: "გამოსაცდელი", en: "Probation" }, freelance: { ka: "ფრილანსი", en: "Freelance" },
  intern: { ka: "სტაჟიორი", en: "Internship" }, service: { ka: "მომსახურება", en: "Service" },
};

const HISTORY_TYPES: Record<string, { ka: string; en: string }> = {
  promotion: { ka: "დაწინაურება", en: "Promotion" }, position_change: { ka: "პოზიციის ცვლილება", en: "Position change" },
  salary_change: { ka: "ხელფასის ცვლილება", en: "Salary change" }, department_change: { ka: "დეპარტამენტის ცვლილება", en: "Department change" },
  termination: { ka: "გათავისუფლება", en: "Termination" },
};

function BentoCard({ icon: Icon, title, subtitle, action, className = "", children }: {
  icon: typeof Clock3;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={`border-border/70 shadow-sm ${className}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
          <div className="min-w-0">
            <CardTitle className="text-base font-semibold">{title}</CardTitle>
            {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Detail({ label, value, className = "" }: { label: string; value?: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 break-words text-sm font-medium text-foreground [overflow-wrap:anywhere]">{value || "—"}</div>
    </div>
  );
}

function formatDate(value: string | null | undefined, language: "ka" | "en") {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  if (language === "ka") {
    const months = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  }
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export function EmployeeProfileBento({ employee, scheduleTemplate, contracts, history, onOpenContracts, onOpenHistory }: EmployeeProfileBentoProps) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const tr = (georgian: string, english: string) => (ka ? georgian : english);
  const [annualUsed, setAnnualUsed] = useState(0);
  const [lastLeave, setLastLeave] = useState<string | null>(null);
  const [leaveLoading, setLeaveLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadLeaveBalance = async () => {
      setLeaveLoading(true);
      const year = new Date().getFullYear();
      const { data } = await supabase
        .from("leave_requests")
        .select("leave_type,start_date,end_date")
        .eq("employee_id", employee.id)
        .eq("status", "approved")
        .eq("leave_type", "annual")
        .gte("start_date", `${year}-01-01`)
        .lte("end_date", `${year}-12-31`);
      if (!active) return;
      const leaves = data || [];
      const used = leaves.reduce((total, leave) => {
        const start = new Date(`${leave.start_date}T00:00:00`);
        const end = new Date(`${leave.end_date}T00:00:00`);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return total;
        return total + Math.max(0, Math.ceil((end.getTime() - start.getTime()) / 86400000) + 1);
      }, 0);
      setAnnualUsed(used);
      setLastLeave(leaves.map((leave) => leave.end_date).sort()[leaves.length - 1] || null);
      setLeaveLoading(false);
    };
    void loadLeaveBalance();
    return () => { active = false; };
  }, [employee.id]);

  const completion = calculateProfileCompletion(employee);
  const remainingLeave = Math.max(0, 24 - annualUsed);
  const activeContract = contracts.find((contract) => contract.status === "signed") || contracts.find((contract) => contract.status === "active");
  const startTime = (employee.custom_start_time || scheduleTemplate?.start_time || "").slice(0, 5);
  const endTime = (employee.custom_end_time || scheduleTemplate?.end_time || "").slice(0, 5);
  const scheduleType = scheduleTemplate ? ({
    fixed_1: tr("ფიქსირებული გრაფიკი I", "Fixed schedule I"),
    fixed_2: tr("ფიქსირებული გრაფიკი II", "Fixed schedule II"),
    timesheet: tr("საათობრივი გრაფიკი", "Hourly schedule"),
    shifts: tr("ცვლების გრაფიკი", "Shift schedule"),
  }[scheduleTemplate.schedule_type] || scheduleTemplate.schedule_type) : null;

  const missingFields = useMemo(() => {
    const fields: { key: string; ka: string; en: string }[] = [
      { key: "phone", ka: "ტელეფონი", en: "Phone" },
      { key: "personal_id_number", ka: "პირადი ნომერი", en: "Personal ID" },
      { key: "date_of_birth", ka: "დაბადების თარიღი", en: "Date of birth" },
      { key: "gender", ka: "სქესი", en: "Gender" },
      { key: "actual_address", ka: "ფაქტიური მისამართი", en: "Actual address" },
      { key: "education", ka: "განათლება", en: "Education" },
      { key: "previous_experience", ka: "სამუშაო გამოცდილება", en: "Work experience" },
      { key: "emergency_contact_name", ka: "გადაუდებელი კონტაქტი", en: "Emergency contact" },
      { key: "emergency_contact_phone", ka: "კონტაქტის ტელეფონი", en: "Emergency phone" },
      { key: "bank_account_number", ka: "საბანკო ანგარიში", en: "Bank account" },
      { key: "bank_name", ka: "ბანკი", en: "Bank" },
    ];
    return fields.filter(({ key }) => {
      const value = employee[key as keyof ProfileEmployee];
      return value === null || value === undefined || value === "";
    });
  }, [employee]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
      <BentoCard
        icon={Clock3}
        title={tr("სამუშაო გრაფიკი", "Work schedule")}
        subtitle={scheduleTemplate?.name || tr("ინდივიდუალური პარამეტრები", "Individual settings")}
        className="lg:col-span-7"
      >
        {scheduleTemplate ? (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Detail label={tr("გრაფიკის ტიპი", "Schedule type")} value={scheduleType} className="col-span-2 sm:col-span-1" />
              <Detail label={tr("სამუშაო საათები", "Working hours")} value={startTime && endTime ? <span className="font-display text-lg tabular-nums">{startTime} — {endTime}</span> : "—"} />
              <Detail label={tr("კვირეული ნორმა", "Weekly norm")} value={scheduleTemplate.weekly_hours ? `${scheduleTemplate.weekly_hours} ${tr("საათი", "hours")}` : "—"} />
            </div>
            <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {(scheduleTemplate.work_days || []).map((day) => (
                  <span key={day} className="rounded-lg border border-border/60 bg-card px-2.5 py-1 text-xs font-medium">{WEEK_DAYS[day]?.[language] || day}</span>
                ))}
                {!scheduleTemplate.work_days?.length && <span className="text-sm text-muted-foreground">{tr("სამუშაო დღეები მითითებული არ არის", "Working days are not specified")}</span>}
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                {scheduleTemplate.no_break ? tr("შესვენების გარეშე", "No break") : `${tr("შესვენება", "Break")}: ${scheduleTemplate.break_duration || 0} ${tr("წუთი", "min")}`}
              </span>
            </div>
            {(employee.custom_start_time || employee.custom_end_time) && (
              <p className="flex items-center gap-2 text-xs text-primary"><BadgeCheck className="h-4 w-4" />{tr("გამოყენებულია თანამშრომლის ინდივიდუალური საათები", "Employee-specific hours are applied")}</p>
            )}
          </div>
        ) : (
          <div className="flex min-h-28 items-center justify-center rounded-xl border border-dashed border-border text-center text-sm text-muted-foreground">
            {tr("სამუშაო გრაფიკი ჯერ არ არის მიბმული", "No work schedule has been assigned yet")}
          </div>
        )}
      </BentoCard>

      <BentoCard
        icon={Umbrella}
        title={tr("შვებულების ბალანსი", "Leave balance")}
        subtitle={`${new Date().getFullYear()} • ${tr("ანაზღაურებადი შვებულება", "Paid annual leave")}`}
        className="lg:col-span-5"
      >
        <div className="flex items-center gap-5">
          <div className="relative h-28 w-28 shrink-0" role="img" aria-label={tr(`${remainingLeave} დღე დარჩენილია 24-დან`, `${remainingLeave} of 24 days remaining`)}>
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="8" className="stroke-muted" />
              <circle
                cx="50" cy="50" r="42" fill="none" strokeWidth="8" strokeLinecap="round"
                className="stroke-primary transition-all duration-500"
                strokeDasharray={2 * Math.PI * 42}
                strokeDashoffset={2 * Math.PI * 42 * (1 - remainingLeave / 24)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-3xl font-semibold tabular-nums">{leaveLoading ? "—" : remainingLeave}</span>
              <span className="text-[10px] text-muted-foreground">/ 24 {tr("დღე", "days")}</span>
            </div>
          </div>
          <div className="min-w-0 space-y-3">
            <div>
              <p className="text-sm font-medium">{tr("დარჩენილი დღეები", "Days remaining")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{tr("დამტკიცებული მოთხოვნების მიხედვით", "Based on approved requests")}</p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2">
              <span className="text-xs text-muted-foreground">{tr("გამოყენებული", "Used")}</span>
              <span className="font-display text-lg font-semibold tabular-nums text-primary">{leaveLoading ? "—" : annualUsed}</span>
            </div>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/60 pt-4 text-xs text-muted-foreground">
          <span>{tr("ბოლო დამტკიცებული შვებულება", "Last approved leave")}</span>
          <span className="font-medium text-foreground">{leaveLoading ? "—" : formatDate(lastLeave, language)}</span>
        </div>
      </BentoCard>

      <SensitiveDataViewer
        employeeId={employee.id}
        employeeName={employee.full_name}
        className="lg:col-span-5"
        rawData={{
          personal_id: employee.personal_id_number || undefined,
          phone: employee.phone || undefined,
          email: employee.email,
          address: employee.actual_address || undefined,
          salary: employee.salary || undefined,
          bank_account: employee.bank_account_number || undefined,
        }}
      >
        <div className="grid grid-cols-2 gap-3 border-t border-border/60 pt-4">
          <Detail label={tr("ბანკი", "Bank")} value={employee.bank_name} />
          <Detail label={tr("საპენსიო სქემა", "Pension scheme")} value={employee.is_pension_payer == null ? "—" : employee.is_pension_payer ? tr("ჩართულია", "Enabled") : tr("გამორთულია", "Disabled")} />
          {employee.tax_benefits && <Detail label={tr("საშემოსავლო შეღავათი", "Tax benefits")} value={employee.tax_benefits} className="col-span-2" />}
        </div>
      </SensitiveDataViewer>

      <BentoCard
        icon={FileText}
        title={tr("აქტიური ხელშეკრულება", "Active contract")}
        subtitle={tr("მიმდინარე სამართლებრივი სტატუსი", "Current legal status")}
        className="lg:col-span-7"
        action={<Button variant="ghost" size="sm" onClick={onOpenContracts}>{tr("ყველა", "View all")}<ArrowRight /></Button>}
      >
        {activeContract ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl font-semibold">{CONTRACT_TYPES[activeContract.contract_type]?.[language] || activeContract.contract_type}</h3>
              <StatusBadge
                status={activeContract.status}
                tone="success"
                pulse={false}
                label={activeContract.status === "signed" ? tr("ხელმოწერილი", "Signed") : tr("აქტიური", "Active")}
              />
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Detail label={tr("ნომერი", "Number")} value={activeContract.contract_number ? `№ ${activeContract.contract_number}` : "—"} />
              <Detail label={tr("დაწყება", "Start date")} value={formatDate(activeContract.start_date, language)} />
              <Detail label={tr("დასრულება", "End date")} value={activeContract.end_date ? formatDate(activeContract.end_date, language) : tr("უვადო", "Indefinite")} />
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><Briefcase className="h-4 w-4 text-primary" />{activeContract.position}</span>
              {activeContract.file_url && <span className="inline-flex items-center gap-2 text-success"><Check className="h-4 w-4" />{tr("ფაილი მიმაგრებულია", "File attached")}</span>}
            </div>
          </div>
        ) : (
          <div className="flex min-h-28 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border text-center">
            <FileText className="h-7 w-7 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{tr("აქტიური ხელშეკრულება არ მოიძებნა", "No active contract found")}</p>
          </div>
        )}
      </BentoCard>

      <BentoCard
        icon={History}
        title={tr("კარიერული ქრონოლოგია", "Career timeline")}
        subtitle={tr("პოზიციისა და გუნდის ცვლილებები", "Role and team milestones")}
        className="lg:col-span-7"
        action={<Button variant="ghost" size="sm" onClick={onOpenHistory}>{tr("სრული ისტორია", "Full history")}<ArrowRight /></Button>}
      >
        {history.length ? (
          <div className="relative space-y-4 before:absolute before:bottom-3 before:left-[5px] before:top-3 before:w-px before:bg-border">
            {history.slice(0, 4).map((item) => {
              const type = HISTORY_TYPES[item.change_type];
              const change = item.new_position || item.new_department;
              return (
                <div key={item.id} className="relative flex gap-4 pl-6">
                  <span className="absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full border-2 border-card bg-primary ring-2 ring-primary/20" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{type?.[language] || item.change_type}</p>
                      <time className="text-xs text-muted-foreground">{formatDate(item.effective_date, language)}</time>
                    </div>
                    {change && <p className="mt-1 text-sm text-muted-foreground">{change}</p>}
                    {item.reason && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.reason}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex min-h-28 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
            {tr("კარიერული მოვლენები ჯერ არ არის ჩაწერილი", "No career events recorded yet")}
          </div>
        )}
      </BentoCard>

      <BentoCard
        icon={BadgeCheck}
        title={tr("პროფილის სისრულე", "Profile completion")}
        subtitle={tr("შევსებული ინფორმაციის მაჩვენებელი", "Information completeness")}
        className="lg:col-span-5"
      >
        <div className="flex items-center gap-5">
          <div className="relative h-24 w-24 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="8" className="stroke-muted" />
              <circle
                cx="50" cy="50" r="42" fill="none" strokeWidth="8" strokeLinecap="round"
                className="stroke-primary transition-all duration-500"
                strokeDasharray={2 * Math.PI * 42}
                strokeDashoffset={2 * Math.PI * 42 * (1 - completion / 100)}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-display text-2xl font-semibold tabular-nums">{completion}%</span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium">{completion === 100 ? tr("პროფილი სრულადაა შევსებული", "Profile is complete") : tr("კიდევ რამდენიმე დეტალია შესავსები", "A few details are still missing")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{tr("სრული პროფილი HR პროცესებს ამარტივებს", "A complete profile simplifies HR workflows")}</p>
          </div>
        </div>
        {missingFields.length > 0 && (
          <div className="mt-5 border-t border-border/60 pt-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">{tr("შესავსებია", "Still needed")}:</p>
            <div className="flex flex-wrap gap-1.5">
              {missingFields.slice(0, 4).map((field) => <span key={field.key} className="rounded-lg bg-muted px-2.5 py-1 text-xs">{field[language]}</span>)}
              {missingFields.length > 4 && <span className="rounded-lg bg-muted px-2.5 py-1 text-xs">+{missingFields.length - 4}</span>}
            </div>
          </div>
        )}
      </BentoCard>

      <BentoCard
        icon={UserRound}
        title={tr("დამატებითი ინფორმაცია", "Additional information")}
        subtitle={tr("პირადი, საგანმანათლებლო და საგანგებო დეტალები", "Personal, education and emergency details")}
        className="lg:col-span-12"
      >
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><UserRound className="h-4 w-4 text-primary" />{tr("პირადი დეტალები", "Personal details")}</h3>
            <Detail label={tr("დაბადების თარიღი", "Date of birth")} value={formatDate(employee.date_of_birth, language)} />
            <Detail label={tr("სქესი", "Gender")} value={employee.gender === "male" ? tr("მამრობითი", "Male") : employee.gender === "female" ? tr("მდედრობითი", "Female") : employee.gender} />
          </section>
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><MapPin className="h-4 w-4 text-primary" />{tr("მისამართები", "Addresses")}</h3>
            <Detail label={tr("ფაქტიური", "Actual")} value={employee.actual_address} />
            <Detail label={tr("იურიდიული", "Legal")} value={employee.legal_address} />
          </section>
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><GraduationCap className="h-4 w-4 text-primary" />{tr("განათლება და გამოცდილება", "Education & experience")}</h3>
            <Detail label={tr("დონე", "Level")} value={employee.education_level} />
            <Detail label={tr("განათლება", "Education")} value={employee.education} />
            <Detail label={tr("წინა გამოცდილება", "Previous experience")} value={employee.previous_experience} />
          </section>
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Phone className="h-4 w-4 text-primary" />{tr("გადაუდებელი კონტაქტი", "Emergency contact")}</h3>
            <Detail label={tr("სახელი", "Name")} value={employee.emergency_contact_name} />
            <Detail label={tr("ტელეფონი", "Phone")} value={employee.emergency_contact_phone} />
            <Detail label={tr("ურთიერთობა", "Relationship")} value={employee.emergency_contact_relation} />
          </section>
        </div>
      </BentoCard>
    </div>
  );
}
