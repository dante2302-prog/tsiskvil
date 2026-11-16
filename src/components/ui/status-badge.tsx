import { cn } from "@/lib/utils";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONE_BY_STATUS: Record<string, StatusTone> = {
  approved: "success", active: "success", paid: "success", completed: "success", done: "success",
  pending: "warning", pending_manager: "warning", pending_hr: "warning", draft: "warning", in_progress: "warning", review: "warning",
  rejected: "danger", inactive: "danger", cancelled: "danger", terminated: "danger", overdue: "danger",
  reimbursed: "info", probation: "info", on_leave: "info",
};

const TONE_CLASS: Record<StatusTone, { wrap: string; dot: string }> = {
  success: { wrap: "bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))] ring-[hsl(var(--success)/0.25)]", dot: "bg-[hsl(var(--success))]" },
  warning: { wrap: "bg-[hsl(var(--warning)/0.12)] text-[hsl(var(--warning))] ring-[hsl(var(--warning)/0.25)]", dot: "bg-[hsl(var(--warning))]" },
  danger: { wrap: "bg-destructive/10 text-destructive ring-destructive/25", dot: "bg-destructive" },
  info: { wrap: "bg-primary/10 text-primary ring-primary/25", dot: "bg-primary" },
  neutral: { wrap: "bg-muted text-muted-foreground ring-border", dot: "bg-muted-foreground" },
};

interface StatusBadgeProps {
  status?: string;
  tone?: StatusTone;
  label: React.ReactNode;
  pulse?: boolean;
  className?: string;
}

export function StatusBadge({ status, tone, label, pulse, className }: StatusBadgeProps) {
  const t = tone ?? TONE_BY_STATUS[status ?? ""] ?? "neutral";
  const c = TONE_CLASS[t];
  const animate = pulse ?? t === "warning";
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", c.wrap, className)}>
      <span className="relative flex h-1.5 w-1.5">
        {animate && <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping motion-reduce:hidden", c.dot)} />}
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", c.dot)} />
      </span>
      {label}
    </span>
  );
}
