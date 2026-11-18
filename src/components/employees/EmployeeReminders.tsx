import { useCallback, useEffect, useMemo, useState } from "react";
import { BellRing, CalendarClock, Check, CheckCircle2, Clock3, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { defaultReminderDateTime, getReminderTiming, toLocalDateTimeInput, type EmployeeReminderStatus } from "@/lib/employeeReminders";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/ui/status-badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

interface EmployeeReminder {
  id: string;
  employee_id: string;
  title: string;
  description: string | null;
  remind_at: string;
  status: EmployeeReminderStatus;
  created_by: string | null;
  completed_at: string | null;
  completed_by: string | null;
  notification_sent_at: string | null;
  created_at: string;
  updated_at: string;
}

type Filter = "active" | "completed" | "all";

export function EmployeeReminders({ employeeId, canManage }: { employeeId: string; canManage: boolean }) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const ka = language === "ka";
  const [items, setItems] = useState<EmployeeReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeReminder | null>(null);
  const [filter, setFilter] = useState<Filter>("active");
  const [form, setForm] = useState({ title: "", description: "", remind_at: "" });

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("employee_reminders")
      .select("id,employee_id,title,description,remind_at,status,created_by,completed_at,completed_by,notification_sent_at,created_at,updated_at")
      .eq("employee_id", employeeId)
      .order("remind_at", { ascending: true });
    if (error) {
      toast.error(ka ? "შეხსენებების ჩატვირთვა ვერ მოხერხდა" : "Could not load reminders");
      setItems([]);
    } else {
      setItems((data || []) as EmployeeReminder[]);
    }
    setLoading(false);
  }, [employeeId, ka]);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setForm({ title: "", description: "", remind_at: defaultReminderDateTime() });
  };

  const openEdit = (item: EmployeeReminder) => {
    setEditing(item);
    setForm({
      title: item.title,
      description: item.description || "",
      remind_at: toLocalDateTimeInput(new Date(item.remind_at)),
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canManage || !user) return;
    const due = new Date(form.remind_at);
    if (!form.title.trim() || Number.isNaN(due.getTime())) {
      toast.error(ka ? "შეავსეთ სათაური და სწორი თარიღი" : "Enter a title and a valid date");
      return;
    }

    setSaving(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      remind_at: due.toISOString(),
    };
    const result = editing
      ? await supabase.from("employee_reminders").update(payload).eq("id", editing.id)
      : await supabase.from("employee_reminders").insert({ ...payload, employee_id: employeeId, created_by: user.id });

    if (result.error) {
      toast.error(ka ? "შეხსენების შენახვა ვერ მოხერხდა" : "Could not save the reminder");
    } else {
      toast.success(editing
        ? (ka ? "შეხსენება განახლდა" : "Reminder updated")
        : (ka ? "შეხსენება დაემატა" : "Reminder added"));
      setDialogOpen(false);
      setEditing(null);
      await load();
    }
    setSaving(false);
  };

  const changeStatus = async (item: EmployeeReminder, status: EmployeeReminderStatus) => {
    if (!canManage) return;
    const { error } = await supabase.from("employee_reminders").update({ status }).eq("id", item.id);
    if (error) {
      toast.error(ka ? "სტატუსის შეცვლა ვერ მოხერხდა" : "Could not update the status");
      return;
    }
    toast.success(status === "completed"
      ? (ka ? "შეხსენება დასრულებულია" : "Reminder completed")
      : (ka ? "შეხსენება კვლავ აქტიურია" : "Reminder reopened"));
    await load();
  };

  const remove = async (id: string) => {
    if (!canManage) return;
    const { error } = await supabase.from("employee_reminders").delete().eq("id", id);
    if (error) {
      toast.error(ka ? "შეხსენების წაშლა ვერ მოხერხდა" : "Could not delete the reminder");
      return;
    }
    toast.success(ka ? "შეხსენება წაიშალა" : "Reminder deleted");
    await load();
  };

  const counts = useMemo(() => ({
    active: items.filter((item) => item.status === "pending").length,
    overdue: items.filter((item) => getReminderTiming(item) === "overdue").length,
    completed: items.filter((item) => item.status === "completed").length,
  }), [items]);

  const visibleItems = items.filter((item) => {
    if (filter === "active") return item.status === "pending";
    if (filter === "completed") return item.status === "completed";
    return true;
  });

  const formatDate = (value: string) => new Intl.DateTimeFormat(ka ? "ka-GE" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

  const timingLabel = (item: EmployeeReminder) => {
    const timing = getReminderTiming(item);
    const labels = {
      upcoming: ka ? "დაგეგმილი" : "Upcoming",
      due_today: ka ? "დღეს" : "Due today",
      overdue: ka ? "ვადაგასული" : "Overdue",
      completed: ka ? "დასრულებული" : "Completed",
      cancelled: ka ? "გაუქმებული" : "Cancelled",
    };
    return { timing, label: labels[timing] };
  };

  return (
    <Card id="reminders" className="scroll-mt-24 overflow-hidden">
      <CardHeader className="gap-4 border-b border-border/60 bg-gradient-to-br from-primary/5 via-transparent to-accent/5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>{ka ? "შეხსენებები" : "Reminders"}</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {ka ? "დაგეგმილი საქმეები და შენიშვნები ზუსტი თარიღით" : "Planned tasks and notes with an exact due date"}
              </p>
            </div>
          </div>
          {canManage && (
            <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (open && !editing) openNew(); }}>
              <DialogTrigger asChild>
                <Button className="gap-2" onClick={openNew}>
                  <Plus className="h-4 w-4" />
                  {ka ? "ახალი შეხსენება" : "New reminder"}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>{editing ? (ka ? "შეხსენების რედაქტირება" : "Edit reminder") : (ka ? "ახალი შეხსენება" : "New reminder")}</DialogTitle>
                  <DialogDescription>
                    {ka ? "ვადის დადგომის შემდეგ შეტყობინება გამოჩნდება სისტემაში." : "An in-app notification appears when the reminder is due."}
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reminder-title">{ka ? "სათაური" : "Title"} *</Label>
                    <Input
                      id="reminder-title"
                      value={form.title}
                      onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                      placeholder={ka ? "მაგ. ხელშეკრულების განახლება" : "e.g. Renew the contract"}
                      maxLength={200}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reminder-at">{ka ? "თარიღი და დრო" : "Date and time"} *</Label>
                    <Input
                      id="reminder-at"
                      type="datetime-local"
                      value={form.remind_at}
                      onChange={(event) => setForm((current) => ({ ...current, remind_at: event.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reminder-description">{ka ? "შენიშვნა" : "Note"}</Label>
                    <Textarea
                      id="reminder-description"
                      value={form.description}
                      onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                      placeholder={ka ? "დამატებითი დეტალები..." : "Additional details..."}
                      maxLength={2000}
                      rows={4}
                    />
                  </div>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                      {ka ? "გაუქმება" : "Cancel"}
                    </Button>
                    <Button type="submit" disabled={saving}>
                      {saving ? (ka ? "ინახება..." : "Saving...") : (ka ? "შენახვა" : "Save")}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: ka ? "აქტიური" : "Active", value: counts.active, icon: Clock3 },
            { label: ka ? "ვადაგასული" : "Overdue", value: counts.overdue, icon: CalendarClock },
            { label: ka ? "დასრულებული" : "Completed", value: counts.completed, icon: CheckCircle2 },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-xl border border-border/60 bg-background/60 p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5" />{label}</div>
              <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap gap-2" aria-label={ka ? "შეხსენებების ფილტრი" : "Reminder filter"}>
          {(["active", "completed", "all"] as Filter[]).map((value) => {
            const label = value === "active" ? (ka ? "აქტიური" : "Active") : value === "completed" ? (ka ? "დასრულებული" : "Completed") : (ka ? "ყველა" : "All");
            return (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  filter === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex justify-center py-10" role="status">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <span className="sr-only">{ka ? "იტვირთება" : "Loading"}</span>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center">
            <BellRing className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 font-medium">{ka ? "შეხსენებები ჯერ არ არის" : "No reminders yet"}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {canManage ? (ka ? "დაამატეთ პირველი შეხსენება თარიღით." : "Add the first dated reminder.") : (ka ? "დაგეგმილი შეხსენებები აქ გამოჩნდება." : "Your scheduled reminders will appear here.")}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleItems.map((item) => {
              const state = timingLabel(item);
              return (
                <article key={item.id} className={cn("rounded-2xl border border-border/70 bg-background/60 p-4", state.timing === "overdue" && "border-destructive/30 bg-destructive/5")}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      {item.status === "completed" ? <CheckCircle2 className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={cn("font-semibold", item.status === "completed" && "text-muted-foreground line-through")}>{item.title}</h3>
                        <StatusBadge status={state.timing} tone={state.timing === "due_today" ? "warning" : state.timing === "upcoming" ? "info" : state.timing === "cancelled" ? "neutral" : undefined} label={state.label} pulse={state.timing === "overdue"} />
                      </div>
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Clock3 className="h-3.5 w-3.5 shrink-0" />
                        {formatDate(item.remind_at)}
                      </p>
                      {item.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{item.description}</p>}
                      {canManage && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => openEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" />{ka ? "რედაქტირება" : "Edit"}
                          </Button>
                          {item.status !== "completed" ? (
                            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => changeStatus(item, "completed")}>
                              <Check className="h-3.5 w-3.5" />{ka ? "დასრულება" : "Complete"}
                            </Button>
                          ) : (
                            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => changeStatus(item, "pending")}>
                              <RotateCcw className="h-3.5 w-3.5" />{ka ? "ხელახლა გახსნა" : "Reopen"}
                            </Button>
                          )}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive">
                                <Trash2 className="h-3.5 w-3.5" />{ka ? "წაშლა" : "Delete"}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{ka ? "წავშალოთ შეხსენება?" : "Delete this reminder?"}</AlertDialogTitle>
                                <AlertDialogDescription>{ka ? "ეს მოქმედება უკან არ ბრუნდება." : "This action cannot be undone."}</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{ka ? "გაუქმება" : "Cancel"}</AlertDialogCancel>
                                <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => remove(item.id)}>
                                  {ka ? "წაშლა" : "Delete"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
