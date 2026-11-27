import { templatePlannedHours } from "@/lib/daySchedule";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar, Clock, UserCheck, Coffee, AlertCircle, Briefcase, Download, Info } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { exportWorkTimeToExcel } from "@/lib/exportWorkTimeToExcel";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useBranchFilter } from "@/hooks/useBranchFilter";


interface Employee {
  id: string;
  full_name: string;
  employee_number?: string;
  position?: string;
  department?: string;
}

interface Department {
  id: string;
  name: string;
}

interface WorkTimeRecord {
  employee_id: string;
  employee_name: string;
  employee_number: string;
  position: string;
  total_hours: number;
  regular_hours: number;
  overtime_hours: number;
  night_overtime_hours: number;
  rest_holiday_hours: number;
  vacation_days: number;
  absence_days: number;
  worked_days: number;
  other: number;
  daily_records: { [key: string]: DailyAttendance };
  planned_hours: number;
}

interface ChartData {
  date: string;
  regular: number;
  overtime: number;
  night: number;
  rest_holiday: number;
}

interface DailyAttendance {
  date: string;
  check_in: string | null;
  check_out: string | null;
  hours: number;
  status: string;
}

interface PublicHoliday {
  id: string;
  name: string;
  holiday_date: string;
  is_recurring: boolean;
  is_active: boolean;
}

export default function WorkTimeTracking() {
  const { toast } = useToast();
  
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [records, setRecords] = useState<WorkTimeRecord[]>([]);
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEmployee, setSelectedEmployee] = useState<string>("all");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
  );
  const [endDate, setEndDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [companyInfo, setCompanyInfo] = useState<any>(null);
  const [publicHolidays, setPublicHolidays] = useState<PublicHoliday[]>([]);
  const branchId = useBranchFilter();


  const isWeekend = (date: Date) => {
    const day = date.getDay();
    return day === 0 || day === 6; // Sunday or Saturday
  };

  const isHoliday = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];
    return publicHolidays.some(holiday => {
      if (holiday.is_recurring) {
        // For recurring holidays, only check month and day
        const holidayMonthDay = holiday.holiday_date.substring(5); // "MM-DD"
        const checkMonthDay = dateStr.substring(5);
        return holidayMonthDay === checkMonthDay;
      }
      return holiday.holiday_date === dateStr;
    });
  };

  const calculateHours = (checkIn: string | null, checkOut: string | null, breakDuration: number = 0) => {
    if (!checkIn || !checkOut) return 0;
    
    const [inHours, inMinutes] = checkIn.split(':').map(Number);
    const [outHours, outMinutes] = checkOut.split(':').map(Number);
    
    const totalMinutes = (outHours * 60 + outMinutes) - (inHours * 60 + inMinutes) - breakDuration;
    return totalMinutes / 60;
  };

  const calculateNightHours = (checkIn: string | null, checkOut: string | null) => {
    if (!checkIn || !checkOut) return 0;
    
    const [inHours, inMinutes] = checkIn.split(':').map(Number);
    const [outHours, outMinutes] = checkOut.split(':').map(Number);
    
    let nightMinutes = 0;
    
    // Convert to minutes from midnight
    const checkInMinutes = inHours * 60 + inMinutes;
    const checkOutMinutes = outHours * 60 + outMinutes;
    
    // Night time is 22:00 (1320 min) to 06:00 (360 min next day)
    const nightStartMinutes = 22 * 60; // 1320
    const nightEndMinutes = 6 * 60;    // 360
    
    // If working overnight (checkOut < checkIn), handle as two days
    if (checkOutMinutes < checkInMinutes) {
      // Evening part: from checkIn to midnight
      if (checkInMinutes >= nightStartMinutes) {
        nightMinutes += (24 * 60) - checkInMinutes;
      } else if (checkInMinutes < nightEndMinutes) {
        nightMinutes += nightEndMinutes - checkInMinutes;
      }
      
      // Morning part: from midnight to checkOut
      if (checkOutMinutes <= nightEndMinutes) {
        nightMinutes += checkOutMinutes;
      } else {
        nightMinutes += nightEndMinutes;
      }
    } else {
      // Same day work
      // Check if any overlap with night period (22:00-24:00)
      if (checkInMinutes < nightStartMinutes && checkOutMinutes > nightStartMinutes) {
        nightMinutes += Math.min(checkOutMinutes, 24 * 60) - nightStartMinutes;
      } else if (checkInMinutes >= nightStartMinutes) {
        nightMinutes += Math.min(checkOutMinutes, 24 * 60) - checkInMinutes;
      }
      
      // Check if any overlap with morning night period (00:00-06:00)
      if (checkInMinutes < nightEndMinutes) {
        nightMinutes += Math.min(checkOutMinutes, nightEndMinutes) - checkInMinutes;
      }
    }
    
    return nightMinutes / 60;
  };

  useEffect(() => {
    fetchPublicHolidays();
  }, []);

  useEffect(() => {
    fetchData();
    fetchCompanyInfo();
    fetchDepartments();
  }, [startDate, endDate, selectedEmployee, selectedDepartment, branchId, publicHolidays]);


  const fetchPublicHolidays = async () => {
    try {
      const { data, error } = await supabase
        .from("public_holidays")
        .select("*")
        .eq("is_active", true);

      if (error) throw error;
      setPublicHolidays(data || []);
    } catch (error: any) {
      console.error("Error fetching public holidays:", error);
      toast({
        title: "შეცდომა",
        description: "დასვენების დღეების ჩატვირთვა ვერ მოხერხდა",
        variant: "destructive",
      });
    }
  };

  const fetchDepartments = async () => {
    try {
      const { data, error } = await supabase
        .from("departments")
        .select("id, name")
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      setDepartments(data || []);
    } catch (error: any) {
      console.error("Error fetching departments:", error);
    }
  };

  const setDateRange = (range: string) => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();
    
    let start: Date;
    let end: Date;

    switch (range) {
      case 'this_month':
        start = new Date(currentYear, currentMonth, 1);
        end = new Date(currentYear, currentMonth + 1, 0);
        break;
      case 'last_month':
        start = new Date(currentYear, currentMonth - 1, 1);
        end = new Date(currentYear, currentMonth, 0);
        break;
      case 'this_quarter':
        const currentQuarter = Math.floor(currentMonth / 3);
        start = new Date(currentYear, currentQuarter * 3, 1);
        end = new Date(currentYear, currentQuarter * 3 + 3, 0);
        break;
      case 'last_quarter':
        const lastQuarter = Math.floor(currentMonth / 3) - 1;
        const quarterYear = lastQuarter < 0 ? currentYear - 1 : currentYear;
        const quarterMonth = lastQuarter < 0 ? 9 : lastQuarter * 3;
        start = new Date(quarterYear, quarterMonth, 1);
        end = new Date(quarterYear, quarterMonth + 3, 0);
        break;
      case 'this_year':
        start = new Date(currentYear, 0, 1);
        end = new Date(currentYear, 11, 31);
        break;
      case 'last_year':
        start = new Date(currentYear - 1, 0, 1);
        end = new Date(currentYear - 1, 11, 31);
        break;
      default:
        return;
    }

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
  };

  const fetchCompanyInfo = async () => {
    try {
      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      if (data) {
        setCompanyInfo(data);
      }
    } catch (error: any) {
      console.error("Error fetching company info:", error);
    }
  };


  const handleExportToExcel = () => {
    const orgInfo = companyInfo ? {
      name: companyInfo.company_name,
      address: companyInfo.address || companyInfo.legal_address || '',
      phone: companyInfo.phone || '',
      email: companyInfo.email || ''
    } : null;

    const success = exportWorkTimeToExcel(
      records,
      orgInfo,
      startDate,
      endDate,
      `სამუშაო_დროის_აღრიცხვა_${startDate}_${endDate}`
    );

    if (success) {
      toast({
        title: "ექსპორტი წარმატებულია",
        description: "სამუშაო დროის აღრიცხვა ჩამოიტვირთა Excel ფორმატში",
      });
    } else {
      toast({
        title: "შეცდომა",
        description: "ექსპორტი ვერ განხორციელდა",
        variant: "destructive",
      });
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);

      // Fetch ALL schedule templates (including custom ones)
      const { data: scheduleTemplatesData, error: templatesError } = await supabase
        .from("schedule_templates")
        .select("*");
      
      if (templatesError) console.error("Error fetching schedule templates:", templatesError);
      // Create map by ID for template lookup
      const scheduleTemplatesById = new Map(
        (scheduleTemplatesData || []).map(t => [t.id, t])
      );

      // Fetch employees
      let employeesQuery = supabase
        .from("employees")
        .select("id, full_name, employee_number, position, department")
        .eq("status", "active")
        .order("full_name");

      if (selectedDepartment !== "all") {
        employeesQuery = employeesQuery.eq("department", selectedDepartment);
      }
      if (branchId) {
        employeesQuery = employeesQuery.eq("branch_id", branchId);
      }

      const { data: employeesData, error: employeesError } = await employeesQuery;

      if (employeesError) throw employeesError;
      setEmployees(employeesData || []);


      // Fetch work schedules WITH template data
      const { data: workSchedulesData, error: workSchedulesError } = await supabase
        .from("work_schedules")
        .select(`
          *,
          schedule_templates (
            id,
            schedule_type,
            name,
            weekly_hours,
            start_time,
            end_time,
            break_duration,
            work_days,
            day_schedules,
            no_break
          )
        `)
        .or(`effective_to.gte.${startDate},effective_to.is.null`)
        .lte("effective_from", endDate);

      if (workSchedulesError) console.error("Error fetching work schedules:", workSchedulesError);

      // Fetch shift schedules
      const { data: shiftSchedulesData, error: shiftSchedulesError } = await supabase
        .from("shift_schedules")
        .select("*")
        .gte("shift_date", startDate)
        .lte("shift_date", endDate);

      if (shiftSchedulesError) console.error("Error fetching shift schedules:", shiftSchedulesError);

      // Fetch attendance
      let attendanceQuery = supabase
        .from("attendance")
        .select(`
          id,
          employee_id,
          date,
          check_in,
          check_out,
          status,
          overtime_hours,
          break_duration,
          employees!attendance_employee_id_fkey(full_name, employee_number, position, department)
        `)
        .gte("date", startDate)
        .lte("date", endDate);

      if (selectedEmployee !== "all") {
        attendanceQuery = attendanceQuery.eq("employee_id", selectedEmployee);
      }
      if (branchId) {
        attendanceQuery = attendanceQuery.eq("branch_id", branchId);
      }

      // Filter by department if selected
      if (selectedDepartment !== "all" || branchId) {
        const scopedEmployeeIds = employeesData?.map(e => e.id) || [];
        if (scopedEmployeeIds.length > 0) {
          attendanceQuery = attendanceQuery.in("employee_id", scopedEmployeeIds);
        } else {
          // No employees in scope
          setRecords([]);
          setLoading(false);
          return;
        }
      }

      const { data: attendanceData, error: attendanceError } = await attendanceQuery;
      if (attendanceError) throw attendanceError;

      // Fetch leave requests
      let leaveQuery = supabase
        .from("leave_requests")
        .select(`
          employee_id,
          start_date,
          end_date,
          status,
          employees!leave_requests_employee_id_fkey(full_name)
        `)
        .eq("status", "approved")
        .gte("end_date", startDate)
        .lte("start_date", endDate);

      if (selectedEmployee !== "all") {
        leaveQuery = leaveQuery.eq("employee_id", selectedEmployee);
      }
      if (branchId) {
        leaveQuery = leaveQuery.eq("branch_id", branchId);
      }

      const { data: leaveData, error: leaveError } = await leaveQuery;
      if (leaveError) throw leaveError;

      // Process data
      const employeeMap = new Map<string, WorkTimeRecord>();

      // Fetch overtime requests
      let overtimeQuery = supabase
        .from("overtime_requests")
        .select("*")
        .eq("status", "approved")
        .gte("work_date", startDate)
        .lte("work_date", endDate);

      if (selectedEmployee !== "all") {
        overtimeQuery = overtimeQuery.eq("employee_id", selectedEmployee);
      }
      if (branchId) {
        overtimeQuery = overtimeQuery.eq("branch_id", branchId);
      }


      const { data: overtimeData, error: overtimeError } = await overtimeQuery;
      if (overtimeError) throw overtimeError;

      // Process attendance with schedule data
      attendanceData?.forEach((att: any) => {
        const empId = att.employee_id;
        if (!employeeMap.has(empId)) {
          employeeMap.set(empId, {
            employee_id: empId,
            employee_name: att.employees.full_name,
            employee_number: att.employees.employee_number || '',
            position: att.employees.position || '',
            total_hours: 0,
            regular_hours: 0,
            overtime_hours: 0,
            night_overtime_hours: 0,
            rest_holiday_hours: 0,
            vacation_days: 0,
            absence_days: 0,
            worked_days: 0,
            other: 0,
            daily_records: {},
            planned_hours: 0
          });
        }

        const record = employeeMap.get(empId)!;
        const attDate = new Date(att.date);
        
        // Check for shift schedule first
        const shiftSchedule = shiftSchedulesData?.find(
          (s: any) => s.employee_id === empId && s.shift_date === att.date
        );
        
        // Then check for work schedule WITH template
        const workSchedule = workSchedulesData?.find(
          (ws: any) => 
            ws.employee_id === empId && 
            ws.effective_from <= att.date &&
            (!ws.effective_to || ws.effective_to >= att.date)
        );

        // Get template from work schedule or fall back to template ID lookup
        const template = workSchedule?.schedule_templates || 
                        (workSchedule?.template_id ? scheduleTemplatesById.get(workSchedule.template_id) : null);
        
        // Calculate daily working hours from template (support all schedule types)
        let workingHoursPerDay = 8; // Default
        if (template) {
          // Use schedule-specific times if available, otherwise template times
          const effectiveStartTime = workSchedule?.start_time || template.start_time;
          const effectiveEndTime = workSchedule?.end_time || template.end_time;
          const effectiveBreakDuration = workSchedule?.break_duration ?? template.break_duration;

          if (effectiveStartTime && effectiveEndTime) {
            const startTime = new Date(`2000-01-01T${effectiveStartTime}`);
            const endTime = new Date(`2000-01-01T${effectiveEndTime}`);
            workingHoursPerDay = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60) - (effectiveBreakDuration || 0) / 60;
          } else if (template.weekly_hours && template.work_days) {
            const workDaysCount = Array.isArray(template.work_days) ? template.work_days.length : 5;
            workingHoursPerDay = template.weekly_hours / workDaysCount;
          }
        }

        const breakDuration = shiftSchedule?.break_duration || 
                             template?.break_duration ||
                             (workSchedule?.no_break ? 0 : workSchedule?.break_duration) || 
                             att.break_duration || 0;
        
        const hours = calculateHours(att.check_in, att.check_out, breakDuration);
        const nightHours = calculateNightHours(att.check_in, att.check_out);
        
        // Calculate planned hours based on schedule template or shift schedule
        const dayPlan = template?.day_schedules ? templatePlannedHours(template, att.date) : null;
        const plannedHours = shiftSchedule ? 
          calculateHours(shiftSchedule.start_time, shiftSchedule.end_time, shiftSchedule.break_duration || 0) :
          (dayPlan ?? workingHoursPerDay);
        
        record.planned_hours += plannedHours;

        // Store daily attendance
        const dateKey = att.date;
        record.daily_records[dateKey] = {
          date: att.date,
          check_in: att.check_in,
          check_out: att.check_out,
          hours: hours,
          status: att.status
        };

        if (att.status === 'present' && hours > 0) {
          record.worked_days++;
          record.night_overtime_hours += nightHours;

          // Calculate scheduled hours for this day
          const scheduledHours = plannedHours;

          if (isHoliday(attDate) || (isWeekend(attDate) && !(dayPlan && dayPlan > 0))) {
            // Weekend/Holiday work - count as regular hours (overtime tracked separately in overtime_requests)
            record.regular_hours += Math.min(hours, scheduledHours);
            record.total_hours += Math.min(hours, scheduledHours);
          } else {
            // Regular work hours - only count up to scheduled hours
            // Overtime beyond scheduled hours is tracked in overtime_requests table
            const regularHoursForDay = Math.min(hours, scheduledHours);
            record.regular_hours += regularHoursForDay;
            record.total_hours += regularHoursForDay;
          }
        } else if (att.status === 'absent') {
          record.absence_days++;
        }
      });

      // Process overtime requests (separate from attendance to avoid duplication)
      overtimeData?.forEach((overtime: any) => {
        const empId = overtime.employee_id;
        if (!employeeMap.has(empId)) {
          const emp = employeesData?.find(e => e.id === empId);
          if (emp) {
            employeeMap.set(empId, {
              employee_id: empId,
              employee_name: emp.full_name,
              employee_number: emp.employee_number || '',
              position: emp.position || '',
              total_hours: 0,
              regular_hours: 0,
              overtime_hours: 0,
              night_overtime_hours: 0,
              rest_holiday_hours: 0,
              vacation_days: 0,
              absence_days: 0,
              worked_days: 0,
              other: 0,
              daily_records: {},
              planned_hours: 0
            });
          }
        }

        const record = employeeMap.get(empId);
        if (record) {
          const overtimeHours = overtime.hours || 0;
          // Add to overtime_hours (not to total_hours yet - will be added at the end)
          record.overtime_hours += overtimeHours;
          
          // Classify overtime by type for rest_holiday_hours tracking
          if (overtime.overtime_type === 'weekend' || overtime.overtime_type === 'holiday') {
            record.rest_holiday_hours += overtimeHours;
          }
        }
      });

      // Process leaves
      leaveData?.forEach((leave: any) => {
        const empId = leave.employee_id;
        if (!employeeMap.has(empId)) {
          const emp = employeesData?.find(e => e.id === empId);
          employeeMap.set(empId, {
            employee_id: empId,
            employee_name: leave.employees.full_name,
            employee_number: emp?.employee_number || '',
            position: emp?.position || '',
            total_hours: 0,
            regular_hours: 0,
            overtime_hours: 0,
            night_overtime_hours: 0,
            rest_holiday_hours: 0,
            vacation_days: 0,
            absence_days: 0,
            worked_days: 0,
            other: 0,
            daily_records: {},
            planned_hours: 0
          });
        }

        const record = employeeMap.get(empId)!;
        const start = new Date(leave.start_date);
        const end = new Date(leave.end_date);
        
        let days = 0;
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          if (!isWeekend(d) && !isHoliday(d)) {
            days++;
          }
        }
        record.vacation_days += days;
      });

      // Add overtime_hours to total_hours for all records
      employeeMap.forEach((record) => {
        record.total_hours += record.overtime_hours;
      });

      setRecords(Array.from(employeeMap.values()));
      
      // Prepare chart data - aggregate by date
      const dateMap = new Map<string, ChartData>();
      
      attendanceData?.forEach((att: any) => {
        const dateKey = att.date;
        const hours = calculateHours(att.check_in, att.check_out, att.break_duration || 0);
        const nightHours = calculateNightHours(att.check_in, att.check_out);
        const attDate = new Date(att.date);
        
        if (!dateMap.has(dateKey)) {
          dateMap.set(dateKey, {
            date: dateKey,
            regular: 0,
            overtime: 0,
            night: nightHours,
            rest_holiday: 0
          });
        }
        
        const chartRecord = dateMap.get(dateKey)!;
        
        if (att.status === 'present' && hours > 0) {
          if (isHoliday(attDate) || isWeekend(attDate)) {
            chartRecord.rest_holiday += hours;
          } else {
            // Only regular hours from attendance
            const regularHours = Math.min(hours, 8);
            chartRecord.regular += regularHours;
          }
        }
      });

      // Add overtime from overtime_requests to chart
      overtimeData?.forEach((overtime: any) => {
        const dateKey = overtime.work_date;
        
        if (!dateMap.has(dateKey)) {
          dateMap.set(dateKey, {
            date: dateKey,
            regular: 0,
            overtime: 0,
            night: 0,
            rest_holiday: 0
          });
        }
        
        const chartRecord = dateMap.get(dateKey)!;
        chartRecord.overtime += overtime.hours || 0;
      });
      
      // Convert to array and sort by date
      const chartDataArray = Array.from(dateMap.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(item => ({
          ...item,
          date: new Date(item.date).toLocaleDateString('ka-GE', { month: 'short', day: 'numeric' })
        }));
      
      setChartData(chartDataArray);
    } catch (error: any) {
      toast({
        title: "შეცდომა",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const totals = records.reduce(
    (acc, record) => ({
      total_hours: acc.total_hours + record.total_hours,
      regular_hours: acc.regular_hours + record.regular_hours,
      overtime_hours: acc.overtime_hours + record.overtime_hours,
      night_overtime_hours: acc.night_overtime_hours + record.night_overtime_hours,
      rest_holiday_hours: acc.rest_holiday_hours + record.rest_holiday_hours,
      vacation_days: acc.vacation_days + record.vacation_days,
      absence_days: acc.absence_days + record.absence_days,
      other: acc.other + record.other,
      planned_hours: acc.planned_hours + record.planned_hours,
    }),
    {
      total_hours: 0,
      regular_hours: 0,
      overtime_hours: 0,
      night_overtime_hours: 0,
      rest_holiday_hours: 0,
      vacation_days: 0,
      absence_days: 0,
      other: 0,
      planned_hours: 0,
    }
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">სამუშაო დროის აღრიცხვა</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleExportToExcel}>
              <Download className="h-4 w-4 mr-2" />
              Excel ექსპორტი
            </Button>
          </div>
        </div>
        
        {/* Info Banner */}
        <Alert className="border-blue-200 bg-blue-50">
          <Info className="h-4 w-4 text-blue-600" />
          <AlertTitle className="text-blue-900">სრული სამუშაო დროის აღრიცხვა</AlertTitle>
          <AlertDescription className="text-blue-800">
            ეს გვერდი აჩვენებს <strong>სრულ სამუშაო დროის აღრიცხვას</strong> - რეგულარული საათები, ღამის საათები, უქმე დღეები და დაგეგმილ საათებთან შედარება. 
            ზეგანაკვეთური სამუშაოს დეტალური ანალიზისთვის იხილეთ{" "}
            <Link to="/overtime-reports" className="underline font-semibold">ზეგანაკვეთური სამუშაოს ანგარიში</Link>.
          </AlertDescription>
        </Alert>
        
        {/* Company Info Display */}
        {companyInfo && (
          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">კომპანიის დასახელება</p>
                  <p className="font-semibold">{companyInfo.company_name}</p>
                </div>
                {companyInfo.identification_code && (
                  <div>
                    <p className="text-sm text-muted-foreground">საიდენტიფიკაციო კოდი</p>
                    <p className="font-semibold">{companyInfo.identification_code}</p>
                  </div>
                )}
                {companyInfo.phone && (
                  <div>
                    <p className="text-sm text-muted-foreground">ტელეფონი</p>
                    <p className="font-semibold">{companyInfo.phone}</p>
                  </div>
                )}
                {companyInfo.email && (
                  <div>
                    <p className="text-sm text-muted-foreground">ელ. ფოსტა</p>
                    <p className="font-semibold">{companyInfo.email}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-muted-foreground">შედგენის თარიღი</p>
                  <p className="font-semibold">{new Date().toLocaleDateString('ka-GE')}</p>
                </div>
                <div className="col-span-2 md:col-span-4">
                  <p className="text-sm text-muted-foreground">საანგარიშო პერიოდი</p>
                  <p className="font-semibold">{startDate} - {endDate}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* Quick date range selection */}
        <div className="flex flex-wrap gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDateRange('this_month')}
          >
            ამ თვე
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDateRange('last_month')}
          >
            წინა თვე
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDateRange('this_quarter')}
          >
            ამ კვარტალი
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDateRange('last_quarter')}
          >
            წინა კვარტალი
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDateRange('this_year')}
          >
            ამ წელი
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDateRange('last_year')}
          >
            წინა წელი
          </Button>
        </div>
        
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium mb-2 block">დეპარტამენტი</label>
            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ყველა დეპარტამენტი</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.name}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium mb-2 block">თანამშრომელი</label>
            <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ყველა თანამშრომელი</SelectItem>
                {employees.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium mb-2 block">დაწყების თარიღი</label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="text-sm font-medium mb-2 block">დასრულების თარიღი</label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="flex items-end">
            <Button onClick={fetchData}>ძებნა</Button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">ჯამური საათები</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.total_hours.toFixed(1)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">რეგულარული საათები</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.regular_hours.toFixed(1)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">ზეგანაკვეთური</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.overtime_hours.toFixed(1)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">დასვენება/უქმე დღეები</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.rest_holiday_hours.toFixed(1)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">ზეგანაკვეთური ღამე</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.night_overtime_hours.toFixed(1)}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">შვებულება</CardTitle>
            <Coffee className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.vacation_days}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">გაცდენები</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.absence_days}</div>
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>სამუშაო საათების დინამიკა</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tick={{ fontSize: 12 }}
                  angle={-45}
                  textAnchor="end"
                  height={80}
                />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="regular" 
                  stroke="hsl(var(--primary))" 
                  name="რეგულარული" 
                  strokeWidth={2}
                />
                <Line 
                  type="monotone" 
                  dataKey="overtime" 
                  stroke="hsl(25, 95%, 53%)" 
                  name="ზეგანაკვეთური" 
                  strokeWidth={2}
                />
                <Line 
                  type="monotone" 
                  dataKey="night" 
                  stroke="hsl(271, 91%, 65%)" 
                  name="ღამის ზეგანაკვეთური" 
                  strokeWidth={2}
                />
                <Line 
                  type="monotone" 
                  dataKey="rest_holiday" 
                  stroke="hsl(221, 83%, 53%)" 
                  name="დასვენება/უქმე" 
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Detailed Table */}
      <Card>
        <CardHeader>
          <CardTitle>დეტალური ინფორმაცია</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">თანამშრომელი</th>
                  <th className="text-left p-2">პირადი ნომერი</th>
                  <th className="text-left p-2">თანამდებობა</th>
                  <th className="text-right p-2">მუშაობის დღეები</th>
                  <th className="text-right p-2 bg-blue-50 dark:bg-blue-950">დაგეგმილი</th>
                  <th className="text-right p-2 bg-green-50 dark:bg-green-950">ფაქტობრივი</th>
                  <th className="text-right p-2 font-semibold">სხვაობა</th>
                  <th className="text-right p-2">რეგულარული</th>
                  <th className="text-right p-2">ზეგანაკვეთური</th>
                  <th className="text-right p-2">ზეგანაკვეთური ღამე</th>
                  <th className="text-right p-2">დასვენება/უქმე</th>
                  <th className="text-right p-2">შვებულება</th>
                  <th className="text-right p-2">გაცდენა</th>
                  <th className="text-right p-2">სხვა</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.employee_id} className="border-b hover:bg-muted/50">
                    <td className="p-2">{record.employee_name}</td>
                    <td className="p-2">{record.employee_number}</td>
                    <td className="p-2">{record.position}</td>
                    <td className="text-right p-2">{record.worked_days}</td>
                    <td className="text-right p-2 bg-blue-50 dark:bg-blue-950">{record.planned_hours.toFixed(1)}</td>
                    <td className="text-right p-2 bg-green-50 dark:bg-green-950 font-semibold">{record.total_hours.toFixed(1)}</td>
                    <td className={`text-right p-2 font-semibold ${
                      record.total_hours - record.planned_hours >= 0 
                        ? 'text-green-600 dark:text-green-400' 
                        : 'text-red-600 dark:text-red-400'
                    }`}>
                      {(record.total_hours - record.planned_hours).toFixed(1)}
                    </td>
                    <td className="text-right p-2">{record.regular_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-orange-600">{record.overtime_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-purple-600">{record.night_overtime_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-blue-600">{record.rest_holiday_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-green-600">{record.vacation_days}</td>
                    <td className="text-right p-2 text-red-600">{record.absence_days}</td>
                    <td className="text-right p-2">{record.other}</td>
                  </tr>
                ))}
                {records.length > 0 && (
                  <tr className="border-t-2 border-primary font-bold bg-muted/50">
                    <td className="p-2" colSpan={3}>სულ:</td>
                    <td className="text-right p-2">{records.reduce((sum, r) => sum + r.worked_days, 0)}</td>
                    <td className="text-right p-2 bg-blue-50 dark:bg-blue-950">{totals.planned_hours.toFixed(1)}</td>
                    <td className="text-right p-2 bg-green-50 dark:bg-green-950">{totals.total_hours.toFixed(1)}</td>
                    <td className={`text-right p-2 ${
                      totals.total_hours - totals.planned_hours >= 0 
                        ? 'text-green-600 dark:text-green-400' 
                        : 'text-red-600 dark:text-red-400'
                    }`}>
                      {(totals.total_hours - totals.planned_hours).toFixed(1)}
                    </td>
                    <td className="text-right p-2">{totals.regular_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-orange-600">{totals.overtime_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-purple-600">{totals.night_overtime_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-blue-600">{totals.rest_holiday_hours.toFixed(1)}</td>
                    <td className="text-right p-2 text-green-600">{totals.vacation_days}</td>
                    <td className="text-right p-2 text-red-600">{totals.absence_days}</td>
                    <td className="text-right p-2">{totals.other}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
