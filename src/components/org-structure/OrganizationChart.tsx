import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Building2, Users, DollarSign, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Employee {
  full_name: string;
  avatar_url: string | null;
}

interface Department {
  id: string;
  name: string;
  name_en: string | null;
  parent_department_id: string | null;
  manager_id: string | null;
  budget: number | null;
  headcount_limit: number | null;
  description: string | null;
  is_active: boolean;
  manager?: Employee;
  employee_count?: number;
  children?: Department[];
}

interface OrganizationChartProps {
  departments: Department[];
  onDepartmentClick?: (dept: Department) => void;
}

const DepartmentNode = ({ 
  department, 
  level = 0,
  onDepartmentClick 
}: { 
  department: Department; 
  level?: number;
  onDepartmentClick?: (dept: Department) => void;
}) => {
  const [isExpanded, setIsExpanded] = useState(level < 2);
  const hasChildren = department.children && department.children.length > 0;

  return (
    <div className="flex flex-col">
      <div className="flex items-start gap-2">
        {hasChildren && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 mt-3 shrink-0"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </Button>
        )}
        
        <Card 
          className={cn(
            "relative overflow-hidden transition-all hover:shadow-lg cursor-pointer border-2",
            !hasChildren && "ml-8",
            department.is_active ? "border-primary/20" : "border-muted"
          )}
          onClick={() => onDepartmentClick?.(department)}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary to-primary/50" />
          
          <div className="p-4 space-y-3">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 flex-1">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Building2 className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-base truncate">{department.name}</h3>
                  {department.name_en && (
                    <p className="text-xs text-muted-foreground truncate">{department.name_en}</p>
                  )}
                </div>
              </div>
              <Badge variant={department.is_active ? "default" : "secondary"} className="shrink-0">
                {department.is_active ? 'აქტიური' : 'არააქტიური'}
              </Badge>
            </div>

            {/* Manager */}
            {department.manager && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={department.manager.avatar_url || undefined} />
                  <AvatarFallback className="text-xs">
                    {department.manager.full_name.split(' ').map(n => n[0]).join('').toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{department.manager.full_name}</p>
                  <p className="text-xs text-muted-foreground">მენეჯერი</p>
                </div>
              </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-500/10">
                <Users className="h-4 w-4 text-blue-600" />
                <div>
                  <p className="text-xs text-muted-foreground">თანამშრომლები</p>
                  <p className="text-sm font-semibold">
                    {department.employee_count || 0}
                    {department.headcount_limit && ` / ${department.headcount_limit}`}
                  </p>
                </div>
              </div>
              
              {department.budget && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-green-500/10">
                  <DollarSign className="h-4 w-4 text-green-600" />
                  <div>
                    <p className="text-xs text-muted-foreground">ბიუჯეტი</p>
                    <p className="text-sm font-semibold">
                      {new Intl.NumberFormat('ka-GE', {
                        style: 'currency',
                        currency: 'GEL',
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                      }).format(department.budget)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div className="ml-6 mt-2 pl-6 border-l-2 border-border space-y-2">
          {department.children!.map((child) => (
            <DepartmentNode
              key={child.id}
              department={child}
              level={level + 1}
              onDepartmentClick={onDepartmentClick}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const OrganizationChart = ({ departments, onDepartmentClick }: OrganizationChartProps) => {
  const [hierarchicalDepartments, setHierarchicalDepartments] = useState<Department[]>([]);

  useEffect(() => {
    // Build hierarchical structure
    const buildHierarchy = (parentId: string | null): Department[] => {
      return departments
        .filter(dept => dept.parent_department_id === parentId)
        .map(dept => ({
          ...dept,
          children: buildHierarchy(dept.id)
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ka'));
    };

    const hierarchy = buildHierarchy(null);
    setHierarchicalDepartments(hierarchy);
  }, [departments]);

  if (hierarchicalDepartments.length === 0) {
    return (
      <Card className="p-12">
        <div className="text-center text-muted-foreground">
          <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>დეპარტამენტები არ არის</p>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {hierarchicalDepartments.map((dept) => (
        <DepartmentNode 
          key={dept.id} 
          department={dept}
          onDepartmentClick={onDepartmentClick}
        />
      ))}
    </div>
  );
};
