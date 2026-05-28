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
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { Plus, Workflow as WorkflowIcon, Play, Trash2, Save, Zap, GitBranch, Bell, Mail, Clock, MessageSquare } from "lucide-react";

interface Workflow {
  id: string;
  name: string;
  description: string | null;
  trigger_type: string;
  schedule_cron: string | null;
  graph: { nodes: Node[]; edges: Edge[] };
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

export default function WorkflowBuilder() {
  const { language } = useLanguage();
  const { toast } = useToast();
  const tr = (ka: string, en: string) => (language === "en" ? en : ka);

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [selected, setSelected] = useState<Workflow | null>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newTrigger, setNewTrigger] = useState<string>("manual");
  const [newCron, setNewCron] = useState("");
  const [loading, setLoading] = useState(true);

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

  const saveGraph = async () => {
    if (!selected) return;
    const { error } = await supabase
      .from("workflows" as any)
      .update({ graph: { nodes, edges } as any })
      .eq("id", selected.id);
    if (error) {
      toast({ title: tr("შენახვის შეცდომა", "Save error"), variant: "destructive" });
    } else {
      toast({ title: tr("შენახულია", "Saved") });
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
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("workflow_runs" as any).insert({
      workflow_id: wf.id,
      status: "success",
      triggered_by: user?.id,
      logs: [{ at: new Date().toISOString(), msg: tr("ხელით გაშვება", "Manual run") }],
      finished_at: new Date().toISOString(),
    } as any);
    toast({
      title: error ? tr("ვერ გაშვდა", "Failed") : tr("გაშვებულია", "Started"),
      variant: error ? "destructive" : "default",
    });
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
              "ვიზუალური ავტომატიზაცია — შექმენი ტრიგერი → პირობა → მოქმედება",
              "Visual automation — create trigger → condition → action"
            )}
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button variant="gradient">
              <Plus className="mr-2 h-4 w-4" />
              {tr("ახალი Workflow", "New Workflow")}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{tr("ახალი Workflow", "New Workflow")}</DialogTitle>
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
                    <SelectItem value="manual">{tr("ხელით", "Manual")}</SelectItem>
                    <SelectItem value="event">{tr("მოვლენა", "Event")}</SelectItem>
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
            <CardTitle className="text-lg">{tr("Workflow-ები", "Workflows")}</CardTitle>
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
                  <Badge variant="outline" className="text-xs">{wf.trigger_type}</Badge>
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
              {selected ? selected.name : tr("აირჩიე Workflow", "Select a workflow")}
            </CardTitle>
            {selected && (
              <div className="flex gap-2 flex-wrap">
                {NODE_PALETTE.map((n) => (
                  <Button key={n.type} variant="outline" size="sm" onClick={() => addNode(n.type)}>
                    <n.icon className="h-3 w-3 mr-1" />
                    {tr(n.label, n.labelEn)}
                  </Button>
                ))}
                <Button size="sm" variant="default" onClick={saveGraph}>
                  <Save className="h-3 w-3 mr-1" />
                  {tr("შენახვა", "Save")}
                </Button>
                <Button size="sm" variant="success" onClick={() => runManually(selected)}>
                  <Play className="h-3 w-3 mr-1" />
                  {tr("გაშვება", "Run")}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => removeWorkflow(selected.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {selected ? (
              <div className="h-[600px] border border-border rounded-lg bg-muted/20">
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
            ) : (
              <div className="h-[600px] flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <WorkflowIcon className="h-16 w-16 mx-auto mb-4 opacity-30" />
                  <p>{tr("აირჩიე ან შექმენი Workflow მარცხნივ", "Pick or create a workflow on the left")}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
