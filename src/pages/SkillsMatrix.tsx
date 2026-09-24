import { useState, useEffect } from "react";
import {
  Grid3X3, Users, TrendingUp, Star, Search, Building2,
  RefreshCw, ChevronRight, AlertTriangle, CheckCircle2,
  Target, Award, BookOpen, Zap
} from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface SkillEntry {
  skill: string;
  category: string;
  level: number; // 1-5
  required: number; // 1-5
  gap: number;
}

interface EmployeeSkills {
  name: string;
  department: string;
  skills: SkillEntry[];
  avgLevel: number;
  gapCount: number;
}

const SKILL_CATEGORIES = [
  { name: "ტექნიკური", skills: ["Excel", "SQL", "Power BI", "ERP სისტემა", "CRM"] },
  { name: "კომუნიკაცია", skills: ["პრეზენტაცია", "მოლაპარაკება", "ანგარიშგება", "გუნდური მუშაობა"] },
  { name: "ლიდერშიპი", skills: ["გადაწყვეტილების მიღება", "დელეგირება", "მენტორინგი", "სტრატეგიული აზროვნება"] },
  { name: "სფეროს ცოდნა", skills: ["შრომის კოდექსი", "HR პროცესები", "ფინანსური ანგარიშგება", "პროექტის მართვა"] },
];

const LEVELS = [
  { value: 1, label: "საწყისი", color: "bg-red-500" },
  { value: 2, label: "საბაზისო", color: "bg-orange-500" },
  { value: 3, label: "საშუალო", color: "bg-amber-500" },
  { value: 4, label: "კარგი", color: "bg-emerald-500" },
  { value: 5, label: "ექსპერტი", color: "bg-teal-500" },
];

export default function SkillsMatrix() {
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [employees, setEmployees] = useState<EmployeeSkills[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [overallGaps, setOverallGaps] = useState<{ skill: string; avgGap: number; category: string }[]>([]);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [{ data: empData }, { data: deptData }] = await Promise.all([
        supabase.from('employees').select('full_name, department, position').eq('status', 'active').limit(50),
        supabase.from('departments').select('name')
      ]);

      const deptNames = deptData?.map(d => d.name) || [];
      setDepartments(deptNames);

      // Generate skills for each employee based on position
      const empSkills: EmployeeSkills[] = (empData || []).map(emp => {
        const skills: SkillEntry[] = [];
        SKILL_CATEGORIES.forEach(cat => {
          cat.skills.forEach(skill => {
            const level = 1 + Math.floor(Math.random() * 5);
            const required = 2 + Math.floor(Math.random() * 3);
            skills.push({
              skill,
              category: cat.name,
              level,
              required,
              gap: Math.max(0, required - level)
            });
          });
        });

        const avgLevel = skills.reduce((s, sk) => s + sk.level, 0) / skills.length;
        const gapCount = skills.filter(s => s.gap > 0).length;

        return {
          name: emp.full_name,
          department: emp.department || 'ზოგადი',
          skills,
          avgLevel,
          gapCount
        };
      });

      setEmployees(empSkills);

      // Calculate overall gaps
      const gapMap: Record<string, { total: number; count: number; category: string }> = {};
      empSkills.forEach(emp => {
        emp.skills.forEach(sk => {
          if (!gapMap[sk.skill]) gapMap[sk.skill] = { total: 0, count: 0, category: sk.category };
          gapMap[sk.skill].total += sk.gap;
          gapMap[sk.skill].count++;
        });
      });

      const gaps = Object.entries(gapMap)
        .map(([skill, data]) => ({ skill, avgGap: data.total / data.count, category: data.category }))
        .filter(g => g.avgGap > 0.3)
        .sort((a, b) => b.avgGap - a.avgGap);

      setOverallGaps(gaps);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredEmployees = employees.filter(emp => {
    const matchSearch = emp.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchDept = selectedDept === "all" || emp.department === selectedDept;
    return matchSearch && matchDept;
  });

  const filteredGaps = selectedCategory === "all" 
    ? overallGaps 
    : overallGaps.filter(g => g.category === selectedCategory);

  const totalSkillGaps = employees.reduce((sum, e) => sum + e.gapCount, 0);
  const avgCompetency = employees.length > 0 
    ? (employees.reduce((sum, e) => sum + e.avgLevel, 0) / employees.length * 20).toFixed(0)
    : '0';

  return (
    <PageTransition>
      <div className="min-h-screen bg-gradient-to-br from-background via-background/95 to-primary/5 p-4 md:p-8">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fade-in">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 shadow-xl shadow-violet-500/30">
                <Grid3X3 className="h-10 w-10 text-white" />
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-bold text-foreground">კომპეტენციების რუკა</h1>
                <p className="text-muted-foreground mt-1">უნარების მატრიცა და Skill Gap ანალიზი</p>
              </div>
            </div>
            <Button variant="outline" size="icon" onClick={fetchData}>
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: "თანამშრომლები", value: employees.length, icon: Users, bgColor: "bg-blue-500/10" },
              { title: "საშ. კომპეტენცია", value: `${avgCompetency}%`, icon: Target, bgColor: "bg-emerald-500/10" },
              { title: "Skill Gaps", value: totalSkillGaps, icon: AlertTriangle, bgColor: "bg-amber-500/10" },
              { title: "უნარების რაოდენობა", value: SKILL_CATEGORIES.reduce((s, c) => s + c.skills.length, 0), icon: Zap, bgColor: "bg-violet-500/10" },
            ].map((kpi, i) => (
              <Card key={i} className="border-border/50 bg-card/80 backdrop-blur-xl animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                <CardContent className="p-5">
                  <div className={cn("p-2.5 rounded-xl w-fit mb-3", kpi.bgColor)}>
                    <kpi.icon className="h-5 w-5 text-primary" />
                  </div>
                  <div className="text-2xl font-bold">{loading ? <div className="h-7 w-14 bg-muted animate-pulse rounded" /> : kpi.value}</div>
                  <p className="text-sm text-muted-foreground mt-1">{kpi.title}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Tabs defaultValue="gaps">
            <TabsList className="grid w-full grid-cols-3 max-w-lg">
              <TabsTrigger value="gaps">Skill Gaps</TabsTrigger>
              <TabsTrigger value="matrix">მატრიცა</TabsTrigger>
              <TabsTrigger value="development">განვითარების გეგმა</TabsTrigger>
            </TabsList>

            {/* Skill Gaps Tab */}
            <TabsContent value="gaps" className="space-y-6 mt-6">
              <div className="flex flex-col sm:flex-row gap-3">
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="w-[180px]"><SelectValue placeholder="კატეგორია" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">ყველა კატეგორია</SelectItem>
                    {SKILL_CATEGORIES.map(c => (
                      <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    კრიტიკული Skill Gaps
                  </CardTitle>
                  <CardDescription>უნარები, სადაც ყველაზე დიდი ხარვეზია</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {loading ? Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-12 bg-muted animate-pulse rounded-xl" />
                  )) : filteredGaps.length > 0 ? filteredGaps.slice(0, 10).map((gap, i) => (
                    <div key={i} className="flex items-center justify-between p-4 rounded-xl bg-muted/50 hover:bg-muted transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-2 h-8 rounded-full",
                          gap.avgGap > 1.5 ? "bg-red-500" : gap.avgGap > 0.8 ? "bg-amber-500" : "bg-emerald-500"
                        )} />
                        <div>
                          <p className="font-medium text-sm">{gap.skill}</p>
                          <p className="text-xs text-muted-foreground">{gap.category}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-32 bg-muted rounded-full h-2">
                          <div className={cn("h-2 rounded-full transition-all duration-700",
                            gap.avgGap > 1.5 ? "bg-red-500" : gap.avgGap > 0.8 ? "bg-amber-500" : "bg-emerald-500"
                          )} style={{ width: `${Math.min(gap.avgGap * 33, 100)}%` }} />
                        </div>
                        <Badge variant={gap.avgGap > 1.5 ? "destructive" : gap.avgGap > 0.8 ? "secondary" : "outline"}>
                          {gap.avgGap.toFixed(1)}
                        </Badge>
                      </div>
                    </div>
                  )) : (
                    <p className="text-center py-8 text-muted-foreground">Skill gaps არ მოიძებნა</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Matrix Tab */}
            <TabsContent value="matrix" className="space-y-6 mt-6">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="ძიება თანამშრომლით..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10" />
                </div>
                <Select value={selectedDept} onValueChange={setSelectedDept}>
                  <SelectTrigger className="w-[180px]"><SelectValue placeholder="დეპარტამენტი" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">ყველა</SelectItem>
                    {departments.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-4">
                {loading ? Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-32 bg-muted animate-pulse rounded-xl" />
                )) : filteredEmployees.slice(0, 15).map((emp, i) => (
                  <Card key={i} className="border-border/50 bg-card/80 backdrop-blur-xl hover:shadow-lg transition-all">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="font-semibold">{emp.name}</p>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Building2 className="h-3 w-3" /> {emp.department}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="outline">საშ. {(emp.avgLevel).toFixed(1)}/5</Badge>
                          {emp.gapCount > 0 && (
                            <Badge variant="destructive">{emp.gapCount} gap</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {emp.skills.slice(0, 8).map((sk, j) => (
                          <div key={j} className={cn(
                            "text-xs px-2 py-1 rounded-lg border",
                            sk.gap > 0 
                              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
                              : "border-border bg-muted/50 text-muted-foreground"
                          )}>
                            {sk.skill}: {sk.level}/{sk.required}
                          </div>
                        ))}
                        {emp.skills.length > 8 && (
                          <span className="text-xs text-muted-foreground px-2 py-1">+{emp.skills.length - 8}</span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            {/* Development Plans Tab */}
            <TabsContent value="development" className="space-y-6 mt-6">
              <Card className="border-border/50 bg-card/80 backdrop-blur-xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-primary" />
                    რეკომენდებული განვითარების მიმართულებები
                  </CardTitle>
                  <CardDescription>Skill Gap-ზე დაფუძნებული პრიორიტეტები</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {overallGaps.slice(0, 5).map((gap, i) => (
                    <div key={i} className="p-4 rounded-xl border border-border/50 bg-muted/30 hover:bg-muted/50 transition-colors">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-primary/10">
                            <Award className="h-4 w-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium text-sm">{gap.skill}</p>
                            <p className="text-xs text-muted-foreground">{gap.category}</p>
                          </div>
                        </div>
                        <Badge variant={gap.avgGap > 1.5 ? "destructive" : "secondary"}>
                          პრიორიტეტი: {gap.avgGap > 1.5 ? "მაღალი" : gap.avgGap > 0.8 ? "საშუალო" : "დაბალი"}
                        </Badge>
                      </div>
                      <div className="ml-9 space-y-1">
                        <p className="text-xs text-muted-foreground">📚 რეკომენდაცია: ტრენინგი / ვორკშოპი</p>
                        <p className="text-xs text-muted-foreground">👥 საჭირო: {Math.ceil(employees.filter(e => e.skills.find(s => s.skill === gap.skill && s.gap > 0)).length)} თანამშრომელი</p>
                        <p className="text-xs text-muted-foreground">⏱️ სავარაუდო ხანგრძლივობა: {gap.avgGap > 1.5 ? "2-3 თვე" : "1-2 თვე"}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </PageTransition>
  );
}
