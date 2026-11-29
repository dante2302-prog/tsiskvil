import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

export type QuickFilter = "all" | "active" | "inactive" | "new";

export function EmployeeQuickFilters({ value, onChange, department, onDepartment, departments, archive = false }: {
  value: QuickFilter; onChange: (v: QuickFilter) => void;
  department: string; onDepartment: (v: string) => void; departments: string[]; archive?: boolean;
}) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const pills: { id: QuickFilter; label: string }[] = archive
    ? [{ id: "all", label: ka ? "ყველა წასული" : "All former employees" }]
    : [
      { id: "all", label: ka ? "ყველა" : "All" },
      { id: "new", label: ka ? "ახალი (90 დღე)" : "New (90 days)" },
    ];
  const pill = (active: boolean) => cn(
    "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
    active ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
  );
  return (
    <div className="space-y-2">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {pills.map((p) => <button key={p.id} type="button" className={pill(value === p.id)} onClick={() => onChange(p.id)}>{p.label}</button>)}
      </div>
      {departments.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button type="button" className={pill(department === "all")} onClick={() => onDepartment("all")}>{ka ? "ყველა დეპარტამენტი" : "All departments"}</button>
          {departments.map((d) => <button key={d} type="button" className={pill(department === d)} onClick={() => onDepartment(d)}>{d}</button>)}
        </div>
      )}
    </div>
  );
}
