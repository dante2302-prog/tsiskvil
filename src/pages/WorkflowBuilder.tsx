import { useEffect, useState, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyNodeChanges,
  applyEdgeChanges,
  type Node,
  type Edge,
  type Connection,
  type NodeChange,
  type EdgeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { Plus, Workflow as WorkflowIcon, Play, Trash2, Save, Zap, GitBranch, Bell, Mail, Clock, MessageSquare, ListPlus, User, Users } from "lucide-react";

interface WorkflowAction {
  type: string;
  role?: string;
  title_ka?: string;
  title_en?: string;
  message_ka?: string;
  message_en?: string;
  description_ka?: string;
  description_en?: string;
  link?: string;
  priority?: string;
  due_in_days?: number;
  task_type?: string;
}

interface TriggerConfig {
  source_table?: string;
  date_field?: string;
  direction?: string;
  periods?: number[];
  match_status?: string | null;
  mode?: string | null;
}

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  trigger_type: string;
  schedule_cron: string | null;
  trigger_config: TriggerConfig | null;
  graph: { nodes?: Node[]; edges?: Edge[]; actions?: WorkflowAction[] } | null;
  is_active: boolean;
  updated_at: string;
}

const NODE_PALETTE = [
  { type: "trigger", label: "ტრიგერი", labelEn: "Trigger", icon: Zap, color: "hsl(45 93% 47%)" },
  { type: "condition", label: "პირობა", labelEn: "Condition", icon: GitBranch, color: "hsl(217 91% 60%)" },
  { type: "notification", label: "შეტყობინება", labelEn: "Notification", icon: Bell, color: "hsl(142 71% 45%)" },
  { type: "email", label: "ელფოსტა", labelEn: "Email", icon: Mail, color: "hsl(280 84% 60%)" },
  { type: "sms", label: "SMS", labelEn: "SMS", icon: MessageSquare, color: "hsl(340 75% 55%)" },
  { type: "delay", label: "დაყოვნება", labelEn: "Delay", icon: Clock, color: "hsl(25 95% 53%)" },
];

const SOURCE_TABLES = [
  { value: "contracts", dateFields: ["end_date", "start_date"] },
  { value: "employees", dateFields: ["hire_date"] },
  { value: "job_vacancies", dateFields: ["opened_date"] },
  { value: "leave_requests", dateFields: ["start_date"] },
];

const ACTION_TYPES = [
  { value: "notify_role", label: "შეტყობინება როლს", labelEn: "Notify role", icon: Users },
  { value: "notify_employee", label: "შეტყობინება თანამშრომელს", labelEn: "Notify employee", icon: User },
  { value: "create_task", label: "დავალების შექმნა", labelEn: "Create task", icon: ListPlus },
];

const DEFAULT_TRIGGER: TriggerConfig = {
  source_table: "contracts",
  date_field: "end_date",
  direction: "before",
  periods: [60, 30, 15, 7],
  match_status: "active",
  mode: null,
};

export default function WorkflowBuilder() {
  const { language } = useLanguage();
  const { toast } = useToast();
  const tr = (ka: string, en: string) => (language === "en" ? en : ka);

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selected, setSelected] = useState<Workflow | null>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [triggerConfig, setTriggerConfig] = useState<TriggerConfig>({ ...DEFAULT_TRIGGER });
  const [actions, setActions] = useState<WorkflowAction[]>([]);
  const [periodsText, setPeriodsText] = useState("60, 30, 15, 7");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newTrigger, setNewTrigger] = useState<string>("manual");
  const [newCron, setNewCron] = useState("");
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("workflows" as any)
      .select("*")
      .order("updated_at", { ascending: false });
    if (!error && data) setWorkflows(data as any);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openWorkflow = (wf: Workflow) => {
    setSelected(wf);
    setNodes((wf.graph?.nodes as Node[]) || []);
    setEdges((wf.graph?.edges as Edge[]) || []);
    const cfg = { ...DEFAULT_TRIGGER, ...(wf.trigger_config || {}) };
    setTriggerConfig(cfg);
    setPeriodsText((cfg.periods || []).join(", "));
    setActions(wf.graph?.actions || []);
  };

  const onNodesChange = useCallback((changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds)), []);
  const onEdgesChange = useCallback((changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)), []);
  const onConnect = useCallback((c: Connection) => setEdges((eds) => addEdge({ ...c, animated: true }, eds)), []);

  const addNode = (type: string) => {
    const def = NODE_PALETTE.find((n) => n.type === type)!;
    const label = language === "en" ? def.labelEn : def.label;
    const newNode: Node = {
      id: `${type}-${Date.now()}`,
      type: "default",
      position: { x: 100 + Math.random() * 300, y: 100 + Math.random() * 200 },
      data: { label: `${label}`, nodeType: type, config: {} },
      style: {
        background: def.color,
        color: "white",
        border: "2px solid hsl(var(--border))",
        borderRadius: 8,
        padding: 12,
        fontWeight: 600,
        minWidth: 140,
      },
    };
    setNodes((n) => [...n, newNode]);
  };

  const saveRule = async () => {
    if (!selected) return;
    const periods = periodsText
      .split(/[,\s]+/)
      .map((p) => parseInt(p, 10))
      .filter((p) => !isNaN(p) && p > 0);
    const cfg: TriggerConfig = { ...triggerConfig, periods };
    if (cfg.source_table === "contracts" && cfg.date_field === "start_date") cfg.mode = "probation";
    else cfg.mode = null;
    const graph = { ...selected.graph, nodes, edges, actions } as any;
    const { error } = await supabase
      .from("workflows" as any)
      .update({ trigger_config: cfg, graph, trigger_type: "date_offset" })
      .eq("id", selected.id);
    if (error) {
      toast({ title: tr("შენახვის შეცდომა", "Save error"), variant: "destructive" });
    } else {
      toast({ title: tr("წესი შენახულია", "Rule saved") });
      load();
    }
  };

  const toggleActive = async (wf: Workflow) => {
    await supabase.from("workflows" as any).update({ is_active: !wf.is_active }).eq("id", wf.id);
    load();
  };

  const removeWorkflow = async (id: string) => {
    if (!confirm(tr("წავშალოთ?", "Delete?"))) return;
    await supabase.from("workflows" as any).delete().eq("id", id);
    if (selected?.id === id) setSelected(null);
    load();
  };

  const runManually = async (wf: Workflow) => {
    setRunning(true);
    const { data, error } = await (supabase as any).rpc("run_workflow", { p_workflow_id: wf.id });
    setRunning(false);
    if (error || !data?.ok) {
      const reason = data?.error === "forbidden" ? tr("უფლება არ გაქვთ", "Not allowed") : tr("შეცდომა გაშვებისას", "Run failed");
      toast({ title: reason, variant: "destructive" });
    } else {
      toast({
        title: tr(
          `გაშვებულია — შექმნილია ${data.actions_created ?? 0} მოქმედება`,
          `Run complete — ${data.actions_created ?? 0} actions created`
        ),
      });
      load();
    }
  };

  const createWorkflow = async () => {
    if (!newName.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    const { error, data } = await supabase
      .from("workflows" as any)
      .insert({
        name: newName.trim(),
        description: newDesc.trim() || null,
        trigger_type: newTrigger,
        schedule_cron: newTrigger === "schedule" ? newCron || null : null,
        trigger_config: { ...DEFAULT_TRIGGER },
        graph: { nodes: [], edges: [], actions: [] },
        created_by: user?.id,
      } as any)
      .select()
      .single();
    if (error) {
      toast({ title: tr("ვერ შეიქმნა", "Failed to create"), variant: "destructive" });
    } else {
      toast({ title: tr("შექმნილია", "Created") });
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      setNewTrigger("manual");
      setNewCron("");
      await load();
      if (data) openWorkflow(data as any);
    }
  };

  const updateAction = (index: number, patch: Partial<WorkflowAction>) => {
    setActions((prev) => prev.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  };

  const removeAction = (index: number) => {
    setActions((prev) => prev.filter((_, i) => i !== index));
  };

  const addAction = () => {
    setActions((prev) => [
      ...prev,
      { type: "notify_role", role: "hr_manager", title_ka: "", title_en: "", message_ka: "", message_en: "", link: "" },
    ]);
  };

  const sourceTableLabel = (table: string) =>
    table === "contracts" ? tr("ხელშეკრულებები", "Contracts")
    : table === "employees" ? tr("თანამშრომლები", "Employees")
    : table === "job_vacancies" ? tr("ვაკანსიები", "Vacancies")
    : tr("შვებულებები", "Leave requests");

  const dateFieldLabel = (field: string) =>
    field === "end_date" ? tr("ვადის დასრულება", "End date")
    : field === "start_date" ? tr("დაწყების თარიღი", "Start date")
    : field === "hire_date" ? tr("დაქირავების თარიღი", "Hire date")
    : tr("გახსნის თარიღი", "Opened date");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <WorkflowIcon className="h-8 w-8 text-primary" />
            {tr("Workflow კონსტრუქტორი", "Workflow Builder")}
          </h1>
          <p className="text-muted-foreground mt-1">
            {tr(
              "ავტომატიზაცია — თუ რაღაც ხდება, გააკეთე ეს",
              "Automation — when something happens, do this"
            )}
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button variant="gradient">
              <Plus className="mr-2 h-4 w-4" />
              {tr("ახალი წესი", "New Rule")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{tr("ახალი წესი", "New Rule")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>{tr("სახელი", "Name")}</Label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} />
              </div>
              <div>
                <Label>{tr("აღწერა", "Description")}</Label>
                <Textarea value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
              </div>
              <div>
                <Label>{tr("ტრიგერი", "Trigger")}</Label>
                <Select value={newTrigger} onValueChange={setNewTrigger}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="date_offset">{tr("თარიღის შეხსენება", "Date reminder")}</SelectItem>
                    <SelectItem value="manual">{tr("ხელით", "Manual")}</SelectItem>
                    <SelectItem value="schedule">{tr("განრიგი (cron)", "Schedule (cron)")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newTrigger === "schedule" && (
                <div>
                  <Label>Cron</Label>
                  <Input value={newCron} onChange={(e) => setNewCron(e.target.value)} placeholder="0 9 * * 1" />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button onClick={createWorkflow}>{tr("შექმნა", "Create")}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* List */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-lg">{tr("წესები", "Rules")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[600px] overflow-y-auto">
            {loading && <p className="text-sm text-muted-foreground">{tr("იტვირთება...", "Loading...")}</p>}
            {!loading && workflows.length === 0 && (
              <p className="text-sm text-muted-foreground">{tr("ცარიელია", "No workflows yet")}</p>
            )}
            {workflows.map((wf) => (
              <div
                key={wf.id}
                onClick={() => openWorkflow(wf)}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selected?.id === wf.id ? "bg-primary/10 border-primary" : "hover:bg-muted/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{wf.name}</span>
                  <Switch
                    checked={wf.is_active}
                    onCheckedChange={(e) => {
                      void e;
                      toggleActive(wf);
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <Badge variant="outline" className="text-xs">
                    {wf.trigger_type === "date_offset" ? tr("თარიღი", "Date") : wf.trigger_type}
                  </Badge>
                  {wf.is_active && <Badge variant="default" className="text-xs">{tr("აქტიური", "Active")}</Badge>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Editor */}
        <Card className="lg:col-span-9">
          <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-lg">
              {selected ? selected.name : tr("აირჩიე წესი", "Select a rule")}
            </CardTitle>
            {selected && (
              <div className="flex gap-2 flex-wrap">
                <Button size="sm" variant="default" onClick={saveRule}>
                  <Save className="h-3 w-3 mr-1" />
                  {tr("შენახვა", "Save")}
                </Button>
                <Button size="sm" variant="success" disabled={running} onClick={() => runManually(selected)}>
                  <Play className="h-3 w-3 mr-1" />
                  {running ? tr("მიმდინარე...", "Running...") : tr("გაშვება", "Run")}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => removeWorkflow(selected.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {selected ? (
              <Tabs defaultValue="rule">
                <TabsList>
                  <TabsTrigger value="rule">{tr("წესი", "Rule")}</TabsTrigger>
                  <TabsTrigger value="canvas">{tr("ვიზუალური სქემა", "Visual canvas")}</TabsTrigger>
                </TabsList>

                {/* If → Then → Action editor */}
                <TabsContent value="rule" className="space-y-5 mt-4">
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <Zap className="h-4 w-4 text-primary" />
                      {tr("თუ… (ტრიგერი)", "If… (Trigger)")}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <Label>{tr("რას ვაკვირდებით", "Watch")}</Label>
                        <Select
                          value={triggerConfig.source_table || "contracts"}
                          onValueChange={(v) => {
                            const table = SOURCE_TABLES.find((t) => t.value === v)!;
                            setTriggerConfig((c) => ({ ...c, source_table: v, date_field: table.dateFields[0] }));
                          }}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {SOURCE_TABLES.map((t) => (
                              <SelectItem key={t.value} value={t.value}>{sourceTableLabel(t.value)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>{tr("თარიღის ველი", "Date field")}</Label>
                        <Select
                          value={triggerConfig.date_field || "end_date"}
                          onValueChange={(v) => setTriggerConfig((c) => ({ ...c, date_field: v }))}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {(SOURCE_TABLES.find((t) => t.value === triggerConfig.source_table)?.dateFields || ["end_date"]).map((f) => (
                              <SelectItem key={f} value={f}>{dateFieldLabel(f)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>{tr("მიმართულება", "Direction")}</Label>
                        <Select
                          value={triggerConfig.direction || "before"}
                          onValueChange={(v) => setTriggerConfig((c) => ({ ...c, direction: v }))}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="before">{tr("…დღით ადრე", "…days before")}</SelectItem>
                            <SelectItem value="after">{tr("…დღით შემდეგ", "…days after")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>{tr("დღეები (მძიმით)", "Days (comma-separated)")}</Label>
                        <Input value={periodsText} onChange={(e) => setPeriodsText(e.target.value)} placeholder="60, 30, 15, 7" />
                      </div>
                      <div>
                        <Label>{tr("სტატუსის ფილტრი (არასავალდებულო)", "Status filter (optional)")}</Label>
                        <Input
                          value={triggerConfig.match_status || ""}
                          onChange={(e) => setTriggerConfig((c) => ({ ...c, match_status: e.target.value || null }))}
                          placeholder="active / open"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <GitBranch className="h-4 w-4 text-primary" />
                      {tr("მაშინ… (მოქმედებები)", "Then… (Actions)")}
                    </h4>
                    <div className="space-y-3">
                      {actions.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                          {tr("მოქმედებები არ არის — დაამატე ქვემოთ", "No actions yet — add one below")}
                        </p>
                      )}
                      {actions.map((action, i) => (
                        <div key={i} className="rounded-lg border border-border p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <Select value={action.type} onValueChange={(v) => updateAction(i, { type: v })}>
                              <SelectTrigger className="w-auto min-w-[220px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ACTION_TYPES.map((t) => (
                                  <SelectItem key={t.value} value={t.value}>{tr(t.label, t.labelEn)}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button size="sm" variant="ghost" onClick={() => removeAction(i)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                          {action.type === "notify_role" && (
                            <div>
                              <Label>{tr("როლი", "Role")}</Label>
                              <Select value={action.role || "hr_manager"} onValueChange={(v) => updateAction(i, { role: v })}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="admin">{tr("ადმინი", "Admin")}</SelectItem>
                                  <SelectItem value="hr_manager">{tr("HR მენეჯერი", "HR manager")}</SelectItem>
                                  <SelectItem value="manager">{tr("ხელმძღვანელი", "Manager")}</SelectItem>
                                  <SelectItem value="employee">{tr("თანამშრომელი", "Employee")}</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )}
                          {action.type === "create_task" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <Label>{tr("პრიორიტეტი", "Priority")}</Label>
                                <Select value={action.priority || "medium"} onValueChange={(v) => updateAction(i, { priority: v })}>
                                  <SelectTrigger><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="low">{tr("დაბალი", "Low")}</SelectItem>
                                    <SelectItem value="medium">{tr("საშუალო", "Medium")}</SelectItem>
                                    <SelectItem value="high">{tr("მაღალი", "High")}</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div>
                                <Label>{tr("ვადა (დღე)", "Due in (days)")}</Label>
                                <Input
                                  type="number"
                                  value={action.due_in_days ?? 7}
                                  onChange={(e) => updateAction(i, { due_in_days: parseInt(e.target.value, 10) || 7 })}
                                />
                              </div>
                            </div>
                          )}
                          {action.type !== "create_task" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <Label>{tr("სათაური", "Title")}</Label>
                                <Input
                                  value={action.title_ka || ""}
                                  onChange={(e) => updateAction(i, { title_ka: e.target.value })}
                                  placeholder={tr("მაგ.: ხელშეკრულების ვადა იწურება", "e.g. Contract expiring")}
                                />
                              </div>
                              <div>
                                <Label>{tr("ბმული (არასავალდებულო)", "Link (optional)")}</Label>
                                <Input
                                  value={action.link || ""}
                                  onChange={(e) => updateAction(i, { link: e.target.value })}
                                  placeholder="/employees"
                                />
                              </div>
                            </div>
                          )}
                          {action.type === "create_task" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <Label>{tr("დავალების სათაური", "Task title")}</Label>
                                <Input
                                  value={action.title_ka || ""}
                                  onChange={(e) => updateAction(i, { title_ka: e.target.value })}
                                  placeholder={tr("მაგ.: განახლება: {{name}}", "e.g. Renewal: {{name}}")}
                                />
                              </div>
                              <div>
                                <Label>{tr("აღწერა", "Description")}</Label>
                                <Input
                                  value={action.description_ka || ""}
                                  onChange={(e) => updateAction(i, { description_ka: e.target.value })}
                                />
                              </div>
                            </div>
                          )}
                          <div>
                            <Label>{tr("ტექსტი ({{name}}, {{date}}, {{days}})", "Text ({{name}}, {{date}}, {{days}})")}</Label>
                            <Textarea
                              value={action.message_ka || ""}
                              onChange={(e) => updateAction(i, { message_ka: e.target.value })}
                              rows={2}
                            />
                          </div>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" onClick={addAction}>
                        <Plus className="h-4 w-4 mr-1" />
                        {tr("მოქმედების დამატება", "Add action")}
                      </Button>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {tr(
                      "წესი დღეში ერთხელ სრულდება ავტომატურად (11:00). „გაშვება“ — ხელით შემოწმება.",
                      "The rule runs once per day automatically (11:00). „Run“ — manual test."
                    )}
                  </p>
                </TabsContent>

                {/* Legacy visual canvas */}
                <TabsContent value="canvas">
                  <div className="flex flex-wrap gap-2 mb-3">
                    {NODE_PALETTE.map((n) => (
                      <Button key={n.type} variant="outline" size="sm" onClick={() => addNode(n.type)}>
                        <n.icon className="h-3 w-3 mr-1" />
                        {tr(n.label, n.labelEn)}
                      </Button>
                    ))}
                  </div>
                  <div className="h-[500px] border border-border rounded-lg bg-muted/20">
                    <ReactFlow
                      nodes={nodes}
                      edges={edges}
                      onNodesChange={onNodesChange}
                      onEdgesChange={onEdgesChange}
                      onConnect={onConnect}
                      fitView
                      proOptions={{ hideAttribution: true }}
                    >
                      <Background gap={20} />
                      <Controls />
                      <MiniMap pannable zoomable />
                    </ReactFlow>
                  </div>
                </TabsContent>
              </Tabs>
            ) : (
              <div className="h-[400px] flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <WorkflowIcon className="h-16 w-16 mx-auto mb-4 opacity-30" />
                  <p>{tr("აირჩიე ან შექმენი წესი მარცხნივ", "Pick or create a rule on the left")}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
