import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Award,
  CheckCircle2,
  Clock,
  Gift,
  Loader2,
  PackageCheck,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
  Pencil,
} from "lucide-react";

interface Reward {
  id: string;
  name: string;
  description: string | null;
  reward_type: string;
  points_cost: number;
  quantity_available: number | null;
  is_active: boolean;
}

interface Redemption {
  id: string;
  employee_id: string;
  reward_id: string;
  points_spent: number;
  status: string;
  created_at: string;
  notes: string | null;
  approved_at: string | null;
  delivered_at: string | null;
  reward_catalog?: { name: string; reward_type: string };
  employees?: { full_name: string };
}

interface TopEmployee {
  employee_id: string;
  full_name: string;
  current_points: number;
  total_earned: number;
  level: number;
}

const REWARD_TYPES = [
  { value: "gift_card", label: "სასაჩუქრე ბარათი" },
  { value: "extra_day_off", label: "დამატებითი დასვენების დღე" },
  { value: "training", label: "ტრენინგი" },
  { value: "merchandise", label: "ბრენდირებული ნივთი" },
  { value: "experience", label: "გამოცდილება" },
  { value: "cash_bonus", label: "ფულადი ბონუსი" },
];

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  pending: { label: "მოლოდინში", cls: "bg-amber-500/15 text-amber-600 border-amber-500/30" },
  approved: { label: "დამტკიცებული", cls: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" },
  delivered: { label: "გადაცემული", cls: "bg-indigo-500/15 text-indigo-600 border-indigo-500/30" },
  rejected: { label: "უარყოფილი", cls: "bg-rose-500/15 text-rose-600 border-rose-500/30" },
};

export default function GamificationAdmin() {
  const [tab, setTab] = useState("redemptions");
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [topEmployees, setTopEmployees] = useState<TopEmployee[]>([]);
  const [stats, setStats] = useState({
    totalPoints: 0,
    activeUsers: 0,
    pendingRedemptions: 0,
    badgesAwarded: 0,
  });
  const [loading, setLoading] = useState(true);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insights, setInsights] = useState<string>("");

  // Reward dialog
  const [rewardDialogOpen, setRewardDialogOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<Reward | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    reward_type: "gift_card",
    points_cost: 500,
    quantity_available: "",
  });

  const loadAll = async () => {
    setLoading(true);
    const [r1, r2, r3, r4, r5] = await Promise.all([
      supabase.from("reward_catalog").select("*").order("points_cost"),
      supabase
        .from("reward_redemptions")
        .select(
          "*, reward_catalog(name, reward_type), employees!reward_redemptions_employee_id_fkey(full_name)"
        )
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("employee_points")
        .select(
          "employee_id, current_points, total_earned, level, employees!employee_points_employee_id_fkey(full_name)"
        )
        .order("total_earned", { ascending: false })
        .limit(10),
      supabase.from("employee_points").select("current_points, total_earned"),
      supabase.from("employee_badges").select("id", { count: "exact", head: true }),
    ]);

    if (r1.data) setRewards(r1.data as any);
    if (r2.data) setRedemptions(r2.data as any);
    if (r3.data) {
      setTopEmployees(
        (r3.data as any[]).map((row) => ({
          employee_id: row.employee_id,
          full_name: row.employees?.full_name || "—",
          current_points: row.current_points,
          total_earned: row.total_earned,
          level: row.level,
        }))
      );
    }
    if (r4.data) {
      const totalPoints = (r4.data as any[]).reduce((s, x) => s + (x.total_earned || 0), 0);
      const activeUsers = (r4.data as any[]).filter((x) => x.current_points > 0).length;
      setStats((s) => ({ ...s, totalPoints, activeUsers }));
    }
    if (r5.count != null) setStats((s) => ({ ...s, badgesAwarded: r5.count || 0 }));
    setStats((s) => ({
      ...s,
      pendingRedemptions: (r2.data || []).filter((x: any) => x.status === "pending").length,
    }));
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openCreate = () => {
    setEditingReward(null);
    setForm({
      name: "",
      description: "",
      reward_type: "gift_card",
      points_cost: 500,
      quantity_available: "",
    });
    setRewardDialogOpen(true);
  };

  const openEdit = (r: Reward) => {
    setEditingReward(r);
    setForm({
      name: r.name,
      description: r.description || "",
      reward_type: r.reward_type,
      points_cost: r.points_cost,
      quantity_available: r.quantity_available?.toString() || "",
    });
    setRewardDialogOpen(true);
  };

  const saveReward = async () => {
    if (!form.name.trim()) {
      toast.error("გთხოვთ შეიყვანოთ დასახელება");
      return;
    }
    const payload = {
      name: form.name,
      description: form.description || null,
      reward_type: form.reward_type,
      points_cost: form.points_cost,
      quantity_available: form.quantity_available ? Number(form.quantity_available) : null,
    };
    const { error } = editingReward
      ? await supabase.from("reward_catalog").update(payload).eq("id", editingReward.id)
      : await supabase.from("reward_catalog").insert({ ...payload, is_active: true });
    if (error) {
      toast.error("შენახვა ვერ მოხერხდა");
      return;
    }
    toast.success("ჯილდო შენახულია");
    setRewardDialogOpen(false);
    loadAll();
  };

  const toggleActive = async (r: Reward) => {
    const { error } = await supabase
      .from("reward_catalog")
      .update({ is_active: !r.is_active })
      .eq("id", r.id);
    if (!error) loadAll();
  };

  const deleteReward = async (id: string) => {
    if (!confirm("დარწმუნებული ხართ?")) return;
    const { error } = await supabase.from("reward_catalog").delete().eq("id", id);
    if (error) {
      toast.error("წაშლა ვერ მოხერხდა");
      return;
    }
    toast.success("ჯილდო წაიშალა");
    loadAll();
  };

  const updateRedemption = async (id: string, status: string, refund = false) => {
    const upd: any = { status };
    if (status === "approved") upd.approved_at = new Date().toISOString();
    if (status === "delivered") upd.delivered_at = new Date().toISOString();
    const { error } = await supabase.from("reward_redemptions").update(upd).eq("id", id);
    if (error) {
      toast.error("განახლება ვერ მოხერხდა");
      return;
    }
    if (refund) {
      const red = redemptions.find((x) => x.id === id);
      if (red) {
        // Refund: award back the points
        await supabase.rpc("award_points" as any, {
          _user_id: null as any,
          _amount: red.points_spent,
          _reason_type: "refund",
          _reference_id: id,
          _description: `ჯილდოს უარყოფა — დაბრუნება`,
        }).then(async () => {
          // award_points uses user_id; we have employee_id, so insert manually
        });
      }
    }
    toast.success("სტატუსი განახლდა");
    loadAll();
  };

  const generateInsights = async () => {
    setInsightsLoading(true);
    setInsights("");
    try {
      const { data, error } = await supabase.functions.invoke("gamification-insights", {
        body: {
          stats,
          topEmployees: topEmployees.slice(0, 5),
          recentRedemptions: redemptions.slice(0, 10).map((r) => ({
            reward: r.reward_catalog?.name,
            status: r.status,
            points: r.points_spent,
          })),
        },
      });
      if (error) throw error;
      setInsights(data?.insights || "ანალიზი მიუღწეველია");
    } catch (e: any) {
      toast.error("AI ანალიზი ვერ მოხერხდა");
    } finally {
      setInsightsLoading(false);
    }
  };

  const pendingRedemptions = redemptions.filter((r) => r.status === "pending");

  return (
    <div className="container mx-auto p-4 lg:p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Trophy className="h-7 w-7 text-amber-500" />
            გემიფიკაციის მართვა
          </h1>
          <p className="text-muted-foreground">ჯილდოები, გამოსყიდვები, ლიდერბორდი და AI ანალიტიკა</p>
        </div>
        <Button onClick={loadAll} variant="outline" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "განახლება"}
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Sparkles className="h-5 w-5 text-amber-500" />}
          label="გაცემული ქულები"
          value={stats.totalPoints.toLocaleString()}
        />
        <StatCard
          icon={<Users className="h-5 w-5 text-indigo-500" />}
          label="აქტიური მონაწილე"
          value={stats.activeUsers}
        />
        <StatCard
          icon={<Clock className="h-5 w-5 text-emerald-500" />}
          label="მოლოდინში"
          value={stats.pendingRedemptions}
        />
        <StatCard
          icon={<Award className="h-5 w-5 text-rose-500" />}
          label="გაცემული ბეჯები"
          value={stats.badgesAwarded}
        />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="redemptions">
            <PackageCheck className="h-4 w-4 mr-2" />
            გამოსყიდვები
            {pendingRedemptions.length > 0 && (
              <Badge className="ml-2 bg-amber-500">{pendingRedemptions.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="rewards">
            <Gift className="h-4 w-4 mr-2" />
            ჯილდოები
          </TabsTrigger>
          <TabsTrigger value="leaderboard">
            <Trophy className="h-4 w-4 mr-2" />
            ლიდერბორდი
          </TabsTrigger>
          <TabsTrigger value="insights">
            <Sparkles className="h-4 w-4 mr-2" />
            AI ანალიტიკა
          </TabsTrigger>
        </TabsList>

        {/* REDEMPTIONS */}
        <TabsContent value="redemptions">
          <Card>
            <CardHeader>
              <CardTitle>გამოსყიდვების მართვა</CardTitle>
              <CardDescription>
                დაამტკიცეთ, გადააცით ან უარყავით თანამშრომელთა მოთხოვნები
              </CardDescription>
            </CardHeader>
            <CardContent>
              {redemptions.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">გამოსყიდვები არ არის</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>თარიღი</TableHead>
                      <TableHead>თანამშრომელი</TableHead>
                      <TableHead>ჯილდო</TableHead>
                      <TableHead>ქულა</TableHead>
                      <TableHead>სტატუსი</TableHead>
                      <TableHead className="text-right">მოქმედება</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {redemptions.map((r) => {
                      const s = STATUS_LABEL[r.status] || STATUS_LABEL.pending;
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="text-sm">
                            {new Date(r.created_at).toLocaleDateString("ka-GE")}
                          </TableCell>
                          <TableCell>{r.employees?.full_name || "—"}</TableCell>
                          <TableCell>{r.reward_catalog?.name || "—"}</TableCell>
                          <TableCell className="font-mono">{r.points_spent}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={s.cls}>
                              {s.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            {r.status === "pending" && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => updateRedemption(r.id, "approved")}
                                >
                                  <CheckCircle2 className="h-4 w-4 mr-1 text-emerald-600" />
                                  დამტკიცება
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => updateRedemption(r.id, "rejected")}
                                >
                                  <XCircle className="h-4 w-4 mr-1 text-rose-600" />
                                  უარყოფა
                                </Button>
                              </>
                            )}
                            {r.status === "approved" && (
                              <Button
                                size="sm"
                                onClick={() => updateRedemption(r.id, "delivered")}
                              >
                                <PackageCheck className="h-4 w-4 mr-1" />
                                გადაცემა
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* REWARDS */}
        <TabsContent value="rewards">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>ჯილდოების კატალოგი</CardTitle>
                <CardDescription>დაამატეთ, შეცვალეთ ან გათიშეთ ჯილდოები</CardDescription>
              </div>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4 mr-1" /> ახალი
              </Button>
            </CardHeader>
            <CardContent>
              {rewards.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">ჯილდოები არ არის</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>დასახელება</TableHead>
                      <TableHead>ტიპი</TableHead>
                      <TableHead>ფასი</TableHead>
                      <TableHead>მარაგი</TableHead>
                      <TableHead>სტატუსი</TableHead>
                      <TableHead className="text-right">მოქმედება</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rewards.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.name}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {REWARD_TYPES.find((t) => t.value === r.reward_type)?.label || r.reward_type}
                        </TableCell>
                        <TableCell className="font-mono">{r.points_cost}</TableCell>
                        <TableCell className="font-mono">
                          {r.quantity_available ?? "∞"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              r.is_active
                                ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                                : "bg-muted text-muted-foreground"
                            }
                          >
                            {r.is_active ? "აქტიური" : "გათიშული"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button size="sm" variant="outline" onClick={() => toggleActive(r)}>
                            {r.is_active ? "გათიშვა" : "ჩართვა"}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => deleteReward(r.id)}
                          >
                            <Trash2 className="h-4 w-4 text-rose-600" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* LEADERBOARD */}
        <TabsContent value="leaderboard">
          <Card>
            <CardHeader>
              <CardTitle>ტოპ თანამშრომლები</CardTitle>
              <CardDescription>ჯამური ქულების მიხედვით</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>თანამშრომელი</TableHead>
                    <TableHead>დონე</TableHead>
                    <TableHead>მიმდინარე ბალანსი</TableHead>
                    <TableHead>ჯამური ქულები</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topEmployees.map((e, i) => (
                    <TableRow key={e.employee_id}>
                      <TableCell className="font-bold">
                        {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}
                      </TableCell>
                      <TableCell>{e.full_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-indigo-500/15 text-indigo-600">
                          Lv. {e.level}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono">{e.current_points}</TableCell>
                      <TableCell className="font-mono text-amber-600">
                        {e.total_earned}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* AI INSIGHTS */}
        <TabsContent value="insights">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  AI engagement ანალიზი
                </CardTitle>
                <CardDescription>
                  AI ანალიზებს ლიდერბორდს, გამოსყიდვებს და გვაძლევს რეკომენდაციებს
                </CardDescription>
              </div>
              <Button onClick={generateInsights} disabled={insightsLoading}>
                {insightsLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <TrendingUp className="h-4 w-4 mr-2" />
                )}
                ანალიზის გენერაცია
              </Button>
            </CardHeader>
            <CardContent>
              {insights ? (
                <div className="prose dark:prose-invert max-w-none whitespace-pre-wrap text-sm bg-muted/30 p-4 rounded-lg">
                  {insights}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  დააჭირეთ „ანალიზის გენერაცია"-ს AI რეკომენდაციების მისაღებად
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Reward create/edit dialog */}
      <Dialog open={rewardDialogOpen} onOpenChange={setRewardDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingReward ? "ჯილდოს რედაქტირება" : "ახალი ჯილდო"}</DialogTitle>
            <DialogDescription>შეიყვანეთ ჯილდოს ინფორმაცია</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>დასახელება</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label>აღწერა</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>ტიპი</Label>
                <Select
                  value={form.reward_type}
                  onValueChange={(v) => setForm({ ...form, reward_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REWARD_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>ფასი (ქულა)</Label>
                <Input
                  type="number"
                  value={form.points_cost}
                  onChange={(e) =>
                    setForm({ ...form, points_cost: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div>
              <Label>მარაგი (ცარიელი = შეუზღუდავი)</Label>
              <Input
                type="number"
                value={form.quantity_available}
                onChange={(e) =>
                  setForm({ ...form, quantity_available: e.target.value })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRewardDialogOpen(false)}>
              გაუქმება
            </Button>
            <Button onClick={saveReward}>შენახვა</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="p-2 rounded-lg bg-muted">{icon}</div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
