import { useEffect, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export type ViewMode = "list" | "grid";

export function useViewMode(key: string, initial: ViewMode = "list") {
  const storageKey = `talentos-view-${key}`;
  const [mode, setMode] = useState<ViewMode>(() => {
    try {
      const v = localStorage.getItem(storageKey);
      return v === "grid" || v === "list" ? v : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(storageKey, mode); } catch {}
  }, [storageKey, mode]);
  return [mode, setMode] as const;
}

export function viewModeClass(mode: ViewMode) {
  return mode === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3 items-start" : "grid gap-3";
}

export function ViewModeToggle({ value, onChange }: { value: ViewMode; onChange: (m: ViewMode) => void }) {
  const { language } = useLanguage();
  const items: { m: ViewMode; Icon: typeof List; label: string }[] = [
    { m: "list", Icon: List, label: language === "ka" ? "სია" : "List" },
    { m: "grid", Icon: LayoutGrid, label: language === "ka" ? "ბადე" : "Grid" },
  ];
  return (
    <div role="group" aria-label={language === "ka" ? "ხედი" : "View"} className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 p-0.5">
      {items.map(({ m, Icon, label }) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          aria-pressed={value === m}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${value === m ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
