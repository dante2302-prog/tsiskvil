import { useEffect, useMemo, useState } from "react";
import { Users, Search, Building2, GripVertical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { PageTransition } from "@/components/PageTransition";
import { useBranchFilter } from "@/hooks/useBranchFilter";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";

function DropZone({ id, disabled, children }: { id: string; disabled: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled });
  return (
    <div ref={setNodeRef} className={cn("rounded-lg p-2 -m-2 transition-colors border-2 border-transparent",
      isOver && "border-dashed border-primary bg-primary/5")}>{children}</div>
  );
}

function DragCard({ id, disabled, children }: { id: string; disabled: boolean; children: React.ReactNode }) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id, disabled });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners}
      className={cn(!disabled && "cursor-grab active:cursor-grabbing touch-none", isDragging && "opacity-40")}>{children}</div>
  );
}

interface DirectoryEmployee {
  id: string;
  full_name: string;
  department: string | null;
}

const UNKNOWN = "უცნობი დეპარტამენტი";

export default function EmployeeDirectory() {
  const [employees, setEmployees] = useState<DirectoryEmployee[]>([]);
  const [deptNames, setDeptNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [dragId, setDragId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    if (e.over) moveTo(String(e.active.id), String(e.over.id));
  };

  const branchId = useBranchFilter();
  const { userRole } = useAuth();
  const canMove = userRole === "admin" || userRole === "hr_manager";

  useEffect(() => {
    const load = async () => {
      try {
        let q = supabase
          .from("employees")
          .select("id, full_name, department")
          .eq("status", "active")
          .order("full_name", { ascending: true });
        if (branchId) q = q.eq("branch_id", branchId);
        const [{ data, error }, { data: depts }] = await Promise.all([
          q,
          supabase.from("departments").select("name").eq("is_active", true),
        ]);
        if (error) throw error;
        setEmployees((data || []) as any);
        setDeptNames((depts || []).map((d: any) => d.name));
      } catch (e) {
        console.error("Failed to load directory", e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [branchId]);

  const departments = useMemo(() => {
    const set = new Set<string>(deptNames);
    employees.forEach((e) => e.department && set.add(e.department));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ka"));
  }, [employees, deptNames]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const matchesQuery = !q || e.full_name?.toLowerCase().includes(q);
      const matchesDept = departmentFilter === "all" || (e.department || UNKNOWN) === departmentFilter;
      return matchesQuery && matchesDept;
    });
  }, [employees, search, departmentFilter]);

  // Group by department; when moving is allowed, show empty departments too so they can receive drops.
  const grouped = useMemo(() => {
    const groups: Record<string, DirectoryEmployee[]> = {};
    if (canMove && !search.trim() && departmentFilter === "all") departments.forEach((d) => (groups[d] = []));
    filtered.forEach((e) => {
      const key = e.department || UNKNOWN;
      (groups[key] ||= []).push(e);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b, "ka"));
  }, [filtered, departments, canMove, search, departmentFilter]);

  const initials = (name: string) =>
    name.split(" ").map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

  const moveTo = async (empId: string, dept: string) => {
    const emp = employees.find((e) => e.id === empId);
    if (!emp || dept === UNKNOWN || emp.department === dept) return;
    const prev = emp.department;
    setEmployees((list) => list.map((e) => (e.id === empId ? { ...e, department: dept } : e)));
    const { error } = await supabase.from("employees").update({ department: dept }).eq("id", empId);
    if (error) {
      setEmployees((list) => list.map((e) => (e.id === empId ? { ...e, department: prev } : e)));
      toast.error("გადატანა ვერ მოხერხდა");
      return;
    }
    toast.success(`${emp.full_name} გადავიდა: ${dept}`);
  };

  return (
    <PageTransition>
      <div className="space-y-6 p-4 md:p-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Users className="h-7 w-7 text-primary" />
            თანამშრომელთა დირექტორია
          </h1>
          <p className="text-muted-foreground mt-1">
            {filtered.length} აქტიური თანამშრომელი
            {canMove && " · გადაათრიეთ თანამშრომელი სხვა დეპარტამენტში"}
          </p>
        </div>

        <Card className="border-none shadow-md">
          <CardContent className="p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="ძიება სახელით..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-full md:w-[240px]">
                <SelectValue placeholder="ყველა დეპარტამენტი" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ყველა დეპარტამენტი</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">იტვირთება...</div>
        ) : grouped.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">თანამშრომელი ვერ მოიძებნა</div>
        ) : (
          <div className="space-y-6">
            <DndContext sensors={sensors} onDragStart={(e) => setDragId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setDragId(null)}>
            {grouped.map(([deptName, members]) => (
              <DropZone key={deptName} id={deptName} disabled={!canMove || deptName === UNKNOWN}>
                <div className="flex items-center gap-2 mb-3">
                  <Building2 className="h-4 w-4 text-primary" />
                  <h2 className="text-lg font-semibold">{deptName}</h2>
                  <Badge variant="secondary">{members.length}</Badge>
                </div>
                {members.length === 0 ? (
                  <div className="text-sm text-muted-foreground border border-dashed rounded-md p-4 text-center">
                    გადმოათრიეთ თანამშრომელი აქ
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {members.map((emp) => (
                      <DragCard key={emp.id} id={emp.id} disabled={!canMove}>
                        <EmpCard emp={emp} canMove={canMove} initials={initials} />
                      </DragCard>
                    ))}
                  </div>
                )}
              </DropZone>
            ))}
            <DragOverlay>
              {dragId && (() => { const emp = employees.find((x) => x.id === dragId); return emp ? <EmpCard emp={emp} canMove initials={initials} /> : null; })()}
            </DragOverlay>
            </DndContext>
          </div>
        )}
      </div>
    </PageTransition>
  );
}

function EmpCard({ emp, canMove, initials }: { emp: DirectoryEmployee; canMove: boolean; initials: (n: string) => string }) {
  return (
    <Card className="border border-border/60 hover:shadow-md hover:border-primary/40 transition-all bg-card">
      <CardContent className="p-4 flex flex-col items-center text-center gap-2 relative">
        {canMove && <GripVertical className="h-4 w-4 text-muted-foreground absolute top-2 right-2" />}
        <Avatar className="h-14 w-14 border-2 border-primary/20">
          <AvatarFallback className="bg-primary/10 text-primary font-semibold">{initials(emp.full_name)}</AvatarFallback>
        </Avatar>
        <div className="text-sm font-medium leading-tight line-clamp-2">{emp.full_name}</div>
        <div className="text-xs text-muted-foreground line-clamp-1">{emp.department || "-"}</div>
      </CardContent>
    </Card>
  );
}
