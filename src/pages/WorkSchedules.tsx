import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getScheduleTypeLabel } from "@/lib/scheduleUtils";
import { usePersistedState } from "@/hooks/usePersistedState";
import { Plus, Search, Calendar, Clock, Pencil, Trash2, Bell, AlertTriangle, PartyPopper, Download, BarChart3, Users, Briefcase, CalendarClock, TrendingUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { SupabaseClient } from '@supabase/supabase-js';
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { exportHolidayWorkToExcel } from "@/lib/exportHolidayWorkToExcel";
import { validateEmployeeSchedules } from "@/lib/validateEmployeeSchedules";

interface WorkSchedule {
  id: string;
  employee_id: string;
  schedule_type: string;
  start_time: string | null;
  end_time: string | null;
  working_hours_per_week: number | null;
  effective_from: string;
  effective_to: string | null;
  break_duration: number | null;
  no_break: boolean | null;
  employees: {
    full_name: string;
    position: string;
  };
}

interface HolidayWorkRecord {
  employee_id: string;
  employee_name: string;
  employee_number: string;
  position: string;
  department: string;
  holiday_name: string;
  holiday_date: string;
  check_in: string;
  check_out: string;
  total_hours: number;
  overtime_hours: number;
  overtime_multiplier: number;
  calculated_overtime: number;
}

export default function WorkSchedules() {
  const navigate = useNavigate();
  const { user, userRole } = useAuth();
  const { t } = useLanguage();
  const [schedules, setSchedules] = useState<WorkSchedule[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = usePersistedState<string>("work-schedules:search", "");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [selectedScheduleType, setSelectedScheduleType] = useState<string>("");
  const [noBreak, setNoBreak] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<WorkSchedule | null>(null);
  const [deleteScheduleId, setDeleteScheduleId] = useState<string | null>(null);
  const [isCheckingSchedules, setIsCheckingSchedules] = useState(false);
  const [holidayWorkRecords, setHolidayWorkRecords] = useState<HolidayWorkRecord[]>([]);
  const [reportYear, setReportYear] = useState<number>(new Date().getFullYear());
  const [loadingReport, setLoadingReport] = useState(false);
  const [scheduleStats, setScheduleStats] = useState<Array<{ name: string; count: number }>>([]);
  const [scheduleTemplates, setScheduleTemplates] = useState<any[]>([]);
  const [autoFilledTimes, setAutoFilledTimes] = useState<{start: string, end: string, break: number} | null>(null);

  const canManage = userRole === 'admin' || userRole === 'hr_manager' || userRole === 'department_manager';

  useEffect(() => {
    fetchSchedules();
    fetchEmployees();
    fetchScheduleTemplates();
    fetchHolidayWorkReport();
  }, [reportYear]);

  const fetchEmployees = async () => {
    try {
      let query = supabase
        .from('employees')
        .select('id, full_name, position, department')
        .eq('status', 'active');

      // Department managers see only their department
      if (userRole === 'department_manager' && user) {
        const { data: me } = await supabase
          .from('employees')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();
        if (me) {
          const { data: dept } = await supabase
            .from('departments')
            .select('name')
            .eq('manager_id', me.id)
            .maybeSingle();
          if (dept) {
            query = query.eq('department', dept.name);
          } else {
            setEmployees([]);
            return;
          }
        }
      }

      const { data, error } = await query;
      if (error) throw error;
      setEmployees(data || []);
    } catch (error: any) {
      console.error('Error fetching employees:', error);
    }
  };

  const fetchScheduleTemplates = async () => {
    try {
      const { data, error } = await supabase
        .from('schedule_templates')
        .select('*')
        .order('name');
      
      if (error) throw error;
      setScheduleTemplates(data || []);
    } catch (error: any) {
      console.error('Error fetching schedule templates:', error);
    }
  };

  const fetchSchedules = async () => {
    setIsFetching(true);
    try {
      const { data, error } = await supabase
        .from('work_schedules')
        .select('*, employees(full_name, position)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSchedules((data as any[]) || []);
    } catch (error: any) {
      toast.error('გრაფიკების ჩატვირთვა ვერ მოხერხდა');
    } finally {
      setIsFetching(false);
    }
  };


  useEffect(() => {
    // Recalculate statistics whenever schedules or templates change
    const templateMap: Record<string, string> = {};
    scheduleTemplates.forEach((t: any) => {
      templateMap[t.schedule_type] = t.name;
    });

    const statsMap: Record<string, Set<string>> = {};

    schedules.forEach((s) => {
      const templateName = templateMap[s.schedule_type] || getScheduleTypeLabel(s.schedule_type);
      if (!statsMap[templateName]) {
        statsMap[templateName] = new Set();
      }
      statsMap[templateName].add(s.employee_id);
    });

    const stats = Object.entries(statsMap).map(([name, employeeSet]) => ({
      name,
      count: employeeSet.size,
    }));

    setScheduleStats(stats);
  }, [schedules, scheduleTemplates]);

  const fetchHolidayWorkReport = async () => {
    setLoadingReport(true);
    try {
      const { data: yearHolidays, error: holidaysError } = await supabase
        .from("public_holidays")
        .select("*")
        .eq("is_active", true);

      if (holidaysError) throw holidaysError;

      const startDate = `${reportYear}-01-01`;
      const endDate = `${reportYear}-12-31`;

      const { data: attendanceData, error: attendanceError } = await supabase
        .from("attendance")
        .select(`
          *,
          employees:employee_id (
            id,
            full_name,
            employee_number,
            position,
            department
          )
        `)
        .gte("date", startDate)
        .lte("date", endDate)
        .not("check_in", "is", null)
        .not("check_out", "is", null);

      if (attendanceError) throw attendanceError;

      const workRecords: HolidayWorkRecord[] = [];

      attendanceData?.forEach((attendance: any) => {
        const attendanceDate = attendance.date;
        
        const matchingHoliday = yearHolidays?.find(holiday => {
          if (holiday.is_recurring) {
            const holidayMonthDay = holiday.holiday_date.substring(5);
            const attendanceMonthDay = attendanceDate.substring(5);
            return holidayMonthDay === attendanceMonthDay;
          }
          return holiday.holiday_date === attendanceDate;
        });

        if (matchingHoliday && attendance.employees) {
          const checkIn = attendance.check_in;
          const checkOut = attendance.check_out;
          
          const [inHours, inMinutes] = checkIn.split(':').map(Number);
          const [outHours, outMinutes] = checkOut.split(':').map(Number);
          const totalMinutes = (outHours * 60 + outMinutes) - (inHours * 60 + inMinutes);
          const totalHours = totalMinutes / 60;
          const multiplier = matchingHoliday.overtime_multiplier || 1.5;

          workRecords.push({
            employee_id: attendance.employees.id,
            employee_name: attendance.employees.full_name,
            employee_number: attendance.employees.employee_number || "-",
            position: attendance.employees.position || "-",
            department: attendance.employees.department || "-",
            holiday_name: matchingHoliday.name,
            holiday_date: attendanceDate,
            check_in: checkIn,
            check_out: checkOut,
            total_hours: Math.round(totalHours * 100) / 100,
            overtime_hours: Math.round(totalHours * 100) / 100,
            overtime_multiplier: multiplier,
            calculated_overtime: Math.round(totalHours * multiplier * 100) / 100,
          });
        }
      });

      setHolidayWorkRecords(workRecords);
    } catch (error: any) {
      console.error("Error fetching holiday work report:", error);
      toast.error('დასვენების დღეების ანგარიშის ჩატვირთვა ვერ მოხერხდა');
    } finally {
      setLoadingReport(false);
    }
  };

  const calculateHolidayWorkStats = () => {
    const totalHours = holidayWorkRecords.reduce((sum, r) => sum + r.total_hours, 0);
    const totalOvertime = holidayWorkRecords.reduce((sum, r) => sum + r.overtime_hours, 0);
    const totalCalculated = holidayWorkRecords.reduce((sum, r) => sum + r.calculated_overtime, 0);
    const uniqueEmployees = new Set(holidayWorkRecords.map(r => r.employee_id)).size;
    
    return {
      totalHours: Math.round(totalHours * 100) / 100,
      totalOvertime: Math.round(totalOvertime * 100) / 100,
      totalCalculated: Math.round(totalCalculated * 100) / 100,
      uniqueEmployees,
      totalRecords: holidayWorkRecords.length,
    };
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    const formData = new FormData(e.currentTarget);

    try {
      const scheduleType = selectedScheduleType || (formData.get('schedule_type') as string);
      
      if (editingSchedule) {
        // Update existing schedule
        const { error } = await supabase
          .from('work_schedules')
          .update({
            schedule_type: scheduleType,
            start_time: formData.get('start_time') as string || null,
            end_time: formData.get('end_time') as string || null,
            working_hours_per_week: ['fixed_1', 'fixed_2'].includes(scheduleType) ? 40 : 
              (formData.get('working_hours_per_week') ? Number(formData.get('working_hours_per_week')) : null),
            effective_from: formData.get('effective_from') as string,
            effective_to: formData.get('effective_to') as string || null,
            break_duration: noBreak ? 0 : (formData.get('break_duration') ? Number(formData.get('break_duration')) : null),
            no_break: noBreak,
          })
          .eq('id', editingSchedule.id);

        if (error) throw error;
        toast.success('გრაფიკი წარმატებით განახლდა');
      } else {
        // Create new schedule(s)
        const employeeIds = selectedEmployees.length > 0 
          ? selectedEmployees 
          : [formData.get('employee_id') as string];

        const basePayload = {
          schedule_type: scheduleType,
          start_time: formData.get('start_time') as string || null,
          end_time: formData.get('end_time') as string || null,
          working_hours_per_week: ['fixed_1', 'fixed_2'].includes(scheduleType) ? 40 : 
            (formData.get('working_hours_per_week') ? Number(formData.get('working_hours_per_week')) : null),
          effective_from: formData.get('effective_from') as string,
          effective_to: formData.get('effective_to') as string || null,
          break_duration: noBreak ? 0 : (formData.get('break_duration') ? Number(formData.get('break_duration')) : null),
          no_break: noBreak,
          created_by: user?.id,
        };

        const payloads = employeeIds.map(empId => ({
          ...basePayload,
          employee_id: empId,
        }));

        const { error } = await supabase
          .from('work_schedules')
          .insert(payloads);

        if (error) throw error;
        toast.success(selectedEmployees.length > 1 
          ? `${selectedEmployees.length} თანამშრომლისთვის გრაფიკი დაემატა` 
          : t('schedules.scheduleAdded'));
      }
      
      setIsDialogOpen(false);
      setSelectedEmployees([]);
      setSelectedScheduleType("");
      setNoBreak(false);
      setEditingSchedule(null);
      fetchSchedules();
      (e.target as HTMLFormElement).reset();
    } catch (error: any) {
      toast.error(error.message || 'შეცდომა მოხდა');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (schedule: WorkSchedule) => {
    setEditingSchedule(schedule);
    setSelectedScheduleType(schedule.schedule_type);
    setNoBreak(schedule.no_break || false);
    setIsDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteScheduleId) return;
    
    try {
      const { error } = await supabase
        .from('work_schedules')
        .delete()
        .eq('id', deleteScheduleId);

      if (error) throw error;
      toast.success('გრაფიკი წაშლილია');
      fetchSchedules();
    } catch (error: any) {
      toast.error(error.message || 'წაშლა ვერ მოხერხდა');
    } finally {
      setDeleteScheduleId(null);
    }
  };

  const handleDialogClose = (open: boolean) => {
    if (!open) {
      setEditingSchedule(null);
      setSelectedEmployees([]);
      setSelectedScheduleType("");
      setNoBreak(false);
    }
    setIsDialogOpen(open);
  };

  const toggleEmployeeSelection = (employeeId: string) => {
    setSelectedEmployees(prev => 
      prev.includes(employeeId) 
        ? prev.filter(id => id !== employeeId)
        : [...prev, employeeId]
    );
  };

  const toggleAllEmployees = () => {
    setSelectedEmployees(prev => 
      prev.length === employees.length ? [] : employees.map(e => e.id)
    );
  };

  const filteredSchedules = schedules.filter((schedule) =>
    schedule.employees?.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getScheduleTypeColor = (type: string) => {
    switch (type) {
      case 'fixed': return 'bg-blue-100 text-blue-700';
      case 'hourly': return 'bg-green-100 text-green-700';
      case 'shift': return 'bg-purple-100 text-purple-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const checkMissingSchedules = async () => {
    setIsCheckingSchedules(true);
    try {
      const result = await validateEmployeeSchedules();
      
      if (!result.valid && result.employeesWithoutSchedules.length > 0) {
        // Send notifications via edge function
        const { data, error } = await supabase.functions.invoke('check-missing-schedules');
        
        if (error) throw error;
        
        toast.error(
          `გაფრთხილება: ${result.employeesWithoutSchedules.length} თანამშრომელს არ აქვს აქტიური გრაფიკი`,
          { 
            duration: 6000,
            id: 'missing-schedules',
            description: result.employeesWithoutSchedules.slice(0, 3).map(e => e.full_name).join(', ') + (result.employeesWithoutSchedules.length > 3 ? ` და კიდევ ${result.employeesWithoutSchedules.length - 3}` : '')
          }
        );
      } else {
        toast.success(
          `✓ ყველა აქტიურ თანამშრომელს აქვს მინიჭებული გრაფიკი (${result.totalEmployees}/${result.totalEmployees})`
        );
      }
    } catch (error: any) {
      toast.error('შემოწმება ვერ მოხერხდა: ' + error.message);
    } finally {
      setIsCheckingSchedules(false);
    }
  };


  const stats = calculateHolidayWorkStats();

  return (
    <div className="space-y-6">
      <Tabs defaultValue="schedules" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="schedules">
            <Calendar className="h-4 w-4 mr-2" />
            სამუშაო გრაფიკები
          </TabsTrigger>
          <TabsTrigger value="holiday-report">
            <BarChart3 className="h-4 w-4 mr-2" />
            დასვენების დღეებში მუშაობა
          </TabsTrigger>
        </TabsList>

        <TabsContent value="schedules" className="mt-6 space-y-6">
      
      {/* Schedule Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {scheduleStats.map((stat, index) => (
          <Card 
            key={index} 
            className="group hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-border/50 bg-gradient-to-br from-card to-card/80 overflow-hidden relative"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors duration-300" />
            <CardHeader className="pb-3 relative">
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors duration-300">
                  <CalendarClock className="h-5 w-5 text-primary" />
                </div>
                <div className="text-xs text-muted-foreground font-medium opacity-60">
                  #{index + 1}
                </div>
              </div>
              <CardTitle className="text-sm font-medium text-muted-foreground mt-3 line-clamp-2 min-h-[40px]">
                {stat.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="relative">
              <div className="flex items-baseline gap-2">
                <div className="text-3xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                  {stat.count}
                </div>
                <Users className="h-4 w-4 text-muted-foreground mb-1" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">თანამშრომელი</p>
            </CardContent>
          </Card>
        ))}
        
        {scheduleStats.length > 0 && (
          <Card className="group hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-background overflow-hidden relative">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-colors duration-300" />
            <div className="absolute -bottom-4 -left-4 w-24 h-24 bg-primary/5 rounded-full blur-2xl" />
            <CardHeader className="pb-3 relative">
              <div className="flex items-center justify-between">
                <div className="p-2 rounded-lg bg-primary/20 group-hover:bg-primary/30 transition-colors duration-300">
                  <TrendingUp className="h-5 w-5 text-primary animate-pulse" />
                </div>
                <div className="p-1.5 rounded-full bg-primary/10">
                  <Briefcase className="h-3.5 w-3.5 text-primary" />
                </div>
              </div>
              <CardTitle className="text-sm font-semibold text-primary mt-3 flex items-center gap-2">
                სულ
                <div className="h-1 w-8 bg-primary/30 rounded-full" />
              </CardTitle>
            </CardHeader>
            <CardContent className="relative">
              <div className="flex items-baseline gap-2">
                <div className="text-4xl font-bold text-primary animate-fade-in">
                  {scheduleStats.reduce((sum, stat) => sum + stat.count, 0)}
                </div>
                <Users className="h-5 w-5 text-primary/70 mb-1" />
              </div>
              <p className="text-xs text-primary/70 mt-1 font-medium">თანამშრომელი</p>
              <div className="mt-3 pt-3 border-t border-primary/10">
                <div className="text-xs text-muted-foreground">
                  {scheduleStats.length} გრაფიკი
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{t('schedules.title')}</h1>
          <p className="mt-2 text-muted-foreground">{t('schedules.description')}</p>
        </div>
        <div className="flex gap-2">
          {canManage && (
            <Button
              variant="outline"
              onClick={checkMissingSchedules}
              disabled={isCheckingSchedules}
              className="gap-2"
            >
              <AlertTriangle className="h-4 w-4" />
              {isCheckingSchedules ? 'შემოწმება...' : 'გრაფიკების შემოწმება'}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => navigate('/schedules?tab=shifts')}
          >
            ცვლების გრაფიკი
          </Button>
          {canManage && (
            <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
              <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                {t('schedules.newSchedule')}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingSchedule ? 'გრაფიკის რედაქტირება' : t('schedules.createSchedule')}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                {!editingSchedule && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label>{t('attendance.employee')} *</Label>
                      <div className="flex items-center gap-2">
                        <Checkbox 
                          id="select-all" 
                          checked={selectedEmployees.length === employees.length}
                          onCheckedChange={toggleAllEmployees}
                        />
                        <Label htmlFor="select-all" className="cursor-pointer">
                          ყველა მონიშვნა
                        </Label>
                      </div>
                    </div>
                    {selectedEmployees.length > 0 ? (
                      <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto">
                        {employees.map((emp) => (
                          <div key={emp.id} className="flex items-center gap-2">
                            <Checkbox 
                              id={emp.id}
                              checked={selectedEmployees.includes(emp.id)}
                              onCheckedChange={() => toggleEmployeeSelection(emp.id)}
                            />
                            <Label htmlFor={emp.id} className="cursor-pointer flex-1">
                              {emp.full_name} - {emp.position}
                            </Label>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Select name="employee_id" required={selectedEmployees.length === 0}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('common.search')} />
                        </SelectTrigger>
                        <SelectContent>
                          {employees.map((emp) => (
                            <SelectItem key={emp.id} value={emp.id}>
                              {emp.full_name} - {emp.position}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {selectedEmployees.length > 0 && (
                      <p className="text-sm text-muted-foreground mt-2">
                        მონიშნულია: {selectedEmployees.length} თანამშრომელი
                      </p>
                    )}
                  </div>
                )}
                <div>
                  <Label htmlFor="schedule_type">{t('schedules.scheduleType')} *</Label>
                  <Select 
                    name="schedule_type" 
                    required 
                    value={selectedScheduleType}
                    onValueChange={(value) => {
                      setSelectedScheduleType(value);
                      // ავტომატურად შევავსოთ საათები შაბლონიდან
                      const selectedTemplate = scheduleTemplates.find(t => t.schedule_type === value);
                      if (selectedTemplate && selectedTemplate.start_time && selectedTemplate.end_time) {
                        setAutoFilledTimes({
                          start: selectedTemplate.start_time,
                          end: selectedTemplate.end_time,
                          break: selectedTemplate.break_duration || 0
                        });
                        // ავტომატურად დავსეტოთ no_break თუ შაბლონში მითითებულია
                        if (selectedTemplate.no_break !== null) {
                          setNoBreak(selectedTemplate.no_break);
                        }
                      } else {
                        setAutoFilledTimes(null);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {scheduleTemplates.map((template) => (
                        <SelectItem key={template.id} value={template.schedule_type}>
                          {template.name} ({template.schedule_type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="start_time">დაწყება *</Label>
                    <Input 
                      id="start_time" 
                      name="start_time" 
                      type="time" 
                      required 
                      key={`start-${autoFilledTimes?.start || editingSchedule?.start_time || ''}`}
                      defaultValue={autoFilledTimes?.start || editingSchedule?.start_time || ''}
                    />
                  </div>
                  <div>
                    <Label htmlFor="end_time">დასრულება *</Label>
                    <Input 
                      id="end_time" 
                      name="end_time" 
                      type="time" 
                      required 
                      key={`end-${autoFilledTimes?.end || editingSchedule?.end_time || ''}`}
                      defaultValue={autoFilledTimes?.end || editingSchedule?.end_time || ''}
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="no_break" 
                      checked={noBreak}
                      onCheckedChange={(checked) => setNoBreak(checked as boolean)}
                    />
                    <Label htmlFor="no_break" className="cursor-pointer">
                      შესვენების გარეშე
                    </Label>
                  </div>
                  {!noBreak && (
                    <div>
                      <Label htmlFor="break_duration">დასვენების გრაფა (წუთებში)</Label>
                      <Input
                        id="break_duration"
                        name="break_duration"
                        type="number"
                        placeholder="60"
                        min="0"
                        key={`break-${autoFilledTimes?.break || editingSchedule?.break_duration || ''}`}
                        defaultValue={autoFilledTimes?.break?.toString() || editingSchedule?.break_duration?.toString() || ''}
                      />
                    </div>
                  )}
                </div>
                {!['fixed_1', 'fixed_2'].includes(selectedScheduleType) && (
                  <div>
                    <Label htmlFor="working_hours_per_week">{t('schedules.hoursPerWeek')}</Label>
                    <Input
                      id="working_hours_per_week"
                      name="working_hours_per_week"
                      type="number"
                      step="0.5"
                      placeholder="40"
                      defaultValue={editingSchedule?.working_hours_per_week || ''}
                    />
                  </div>
                )}
                <div>
                  <Label htmlFor="effective_from">{t('schedules.effectiveFrom')} *</Label>
                  <Input 
                    id="effective_from" 
                    name="effective_from" 
                    type="date" 
                    required 
                    defaultValue={editingSchedule?.effective_from || ''}
                  />
                </div>
                <div>
                  <Label htmlFor="effective_to">{t('schedules.effectiveTo')}</Label>
                  <Input 
                    id="effective_to" 
                    name="effective_to" 
                    type="date" 
                    defaultValue={editingSchedule?.effective_to || ''}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? t('common.loading') : t('common.save')}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={t('common.search')}
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="grid gap-4">
        {isFetching ? (
          <div className="flex h-40 items-center justify-center text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : filteredSchedules.length === 0 ? (
          <div className="flex h-40 items-center justify-center text-muted-foreground">
            გრაფიკები არ მოიძებნა
          </div>
        ) : filteredSchedules.map((schedule) => (
          <Card key={schedule.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">{schedule.employees?.full_name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{schedule.employees?.position}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={getScheduleTypeColor(schedule.schedule_type)}>
                    {getScheduleTypeLabel(schedule.schedule_type)}
                  </Badge>
                  {canManage && (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleEdit(schedule)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteScheduleId(schedule.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 text-sm">
                {schedule.start_time && schedule.end_time && (
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span>{schedule.start_time} - {schedule.end_time}</span>
                  </div>
                )}
                {schedule.break_duration !== null && schedule.break_duration !== undefined && (
                  <div>
                    <span className="font-medium">დასვენება:</span> {schedule.no_break ? 'შესვენების გარეშე' : `${schedule.break_duration} წუთი`}
                  </div>
                )}
                {schedule.working_hours_per_week && (
                  <div>
                    <span className="font-medium">{t('schedules.hoursPerWeek')}:</span> {schedule.working_hours_per_week}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span>
                    {new Date(schedule.effective_from).toLocaleDateString('ka-GE')}
                    {schedule.effective_to && ` - ${new Date(schedule.effective_to).toLocaleDateString('ka-GE')}`}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredSchedules.length === 0 && (
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          {t('schedules.noSchedulesFound')}
        </div>
      )}

      <AlertDialog open={!!deleteScheduleId} onOpenChange={() => setDeleteScheduleId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>დარწმუნებული ხართ?</AlertDialogTitle>
            <AlertDialogDescription>
              გრაფიკი სამუდამოდ წაიშლება. ეს მოქმედება შეუქცევადია.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>გაუქმება</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              წაშლა
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </TabsContent>

    <TabsContent value="holiday-report" className="mt-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-orange-500/20 p-2">
                <PartyPopper className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <CardTitle className="text-xl">დასვენების დღეებში მუშაობის ანგარიში</CardTitle>
                <CardDescription>ოვერთაიმის კოეფიციენტებით გაანგარიშებული საათები</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label>წელი:</Label>
                <Select
                  value={reportYear.toString()}
                  onValueChange={(value) => setReportYear(parseInt(value))}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026].map((year) => (
                      <SelectItem key={year} value={year.toString()}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => exportHolidayWorkToExcel(holidayWorkRecords, reportYear)}
                disabled={holidayWorkRecords.length === 0}
                variant="outline"
              >
                <Download className="h-4 w-4 mr-2" />
                Excel ექსპორტი
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  სულ ჩანაწერი
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalRecords}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  თანამშრომლები
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.uniqueEmployees}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  სულ საათები
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalHours}h</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  ოვერთაიმი
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">{stats.totalOvertime}h</div>
              </CardContent>
            </Card>
            <Card className="border-orange-500/50 bg-orange-50 dark:bg-orange-950/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-orange-900 dark:text-orange-100">
                  გაანგარიშებული
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-700 dark:text-orange-400">
                  {stats.totalCalculated}h
                </div>
                <p className="text-xs text-orange-600 dark:text-orange-500 mt-1">
                  კოეფიციენტით
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Report Table */}
          <Card>
            <CardHeader>
              <CardTitle>დეტალური ანგარიში</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingReport ? (
                <div className="text-center py-8 text-muted-foreground">
                  იტვირთება...
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>თანამშრომელი</TableHead>
                      <TableHead>პირადი ნომერი</TableHead>
                      <TableHead>თანამდებობა</TableHead>
                      <TableHead>დეპარტამენტი</TableHead>
                      <TableHead>დღესასწაული</TableHead>
                      <TableHead>თარიღი</TableHead>
                      <TableHead>შემოსვლა</TableHead>
                      <TableHead>გასვლა</TableHead>
                      <TableHead className="text-right">საათები</TableHead>
                      <TableHead className="text-right">კოეფ.</TableHead>
                      <TableHead className="text-right">გაანგარიშებული</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {holidayWorkRecords.map((record, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium">{record.employee_name}</TableCell>
                        <TableCell>{record.employee_number}</TableCell>
                        <TableCell>{record.position}</TableCell>
                        <TableCell>{record.department}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <PartyPopper className="h-4 w-4 text-orange-500" />
                            {record.holiday_name}
                          </div>
                        </TableCell>
                        <TableCell>{new Date(record.holiday_date).toLocaleDateString('ka-GE')}</TableCell>
                        <TableCell>{record.check_in}</TableCell>
                        <TableCell>{record.check_out}</TableCell>
                        <TableCell className="text-right font-semibold">
                          {record.total_hours}h
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline" className="font-mono">
                            {record.overtime_multiplier}x
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge variant="destructive" className="font-semibold">
                            {record.calculated_overtime}h
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {holidayWorkRecords.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center text-muted-foreground py-8">
                          არჩეულ პერიოდში დასვენების დღეებში მუშაობის ჩანაწერები არ მოიძებნა
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </TabsContent>
  </Tabs>
    </div>
  );
}
