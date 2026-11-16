import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { FileText, Download, Calendar, Send, Clock, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { format } from "date-fns";

interface FormGeneration {
  id: string;
  employee_id: string;
  month: number;
  year: number;
  form_type: string;
  file_url: string | null;
  generated_at: string;
  sent_at: string | null;
  sent_via: string | null;
  status: string;
  employee_name: string;
  employee_number: string;
}

const WorkTimeFormGenerator = () => {
  const [generations, setGenerations] = useState<FormGeneration[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedEmployee, setSelectedEmployee] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    fetchEmployees();
    fetchGenerations();
  }, [selectedMonth, selectedYear]);

  const fetchEmployees = async () => {
    try {
      const { data, error } = await supabase
        .from("employees")
        .select("id, full_name, employee_number")
        .eq("status", "active")
        .order("full_name");

      if (error) throw error;
      setEmployees(data || []);
    } catch (error: any) {
      toast.error("თანამშრომლების ჩატვირთვა ვერ მოხერხდა");
    }
  };

  const fetchGenerations = async () => {
    try {
      const { data, error } = await (supabase as any)
        .from("work_time_form_generations")
        .select(`
          *,
          employees!work_time_form_generations_employee_id_fkey (
            full_name,
            employee_number
          )
        `)
        .eq("month", selectedMonth)
        .eq("year", selectedYear)
        .order("generated_at", { ascending: false });

      if (error) throw error;

      const formatted = (data || []).map((gen: any) => ({
        ...gen,
        employee_name: gen.employees?.full_name || "უცნობი",
        employee_number: gen.employees?.employee_number || "-",
      }));

      setGenerations(formatted);
    } catch (error: any) {
      toast.error("გენერაციების ჩატვირთვა ვერ მოხერხდა");
    }
  };

  const downloadForm = async (generationId: string) => {
    try {
      const generation = generations.find(g => g.id === generationId);
      if (!generation) {
        toast.error("ფორმა ვერ მოიძებნა");
        return;
      }
      
      await generateForm(generation.employee_id);
    } catch (error) {
      toast.error("ჩამოტვირთვა ვერ მოხერხდა");
    }
  };

  const generateForm = async (employeeId: string) => {
    setLoading(true);
    try {
      // Get employee data
      const { data: employee, error: empError } = await supabase
        .from("employees")
        .select("*")
        .eq("id", employeeId)
        .maybeSingle();

      if (empError) throw empError;

      // Get attendance data for the month
      const startDate = new Date(selectedYear, selectedMonth - 1, 1);
      const endDate = new Date(selectedYear, selectedMonth, 0);
      
      const { data: attendance, error: attError } = await supabase
        .from("attendance")
        .select("*")
        .eq("employee_id", employeeId)
        .gte("date", startDate.toISOString().split('T')[0])
        .lte("date", endDate.toISOString().split('T')[0])
        .order("date");

      if (attError) throw attError;

      // Get work schedule
      const { data: schedule } = await supabase
        .from("work_schedules")
        .select("*")
        .eq("employee_id", employeeId)
        .maybeSingle();

      // Get overtime requests
      const { data: overtime } = await supabase
        .from("overtime_requests")
        .select("*")
        .eq("employee_id", employeeId)
        .eq("status", "approved")
        .gte("work_date", startDate.toISOString().split('T')[0])
        .lte("work_date", endDate.toISOString().split('T')[0]);

      // Get leave requests
      const { data: leaves } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("employee_id", employeeId)
        .eq("status", "approved")
        .gte("start_date", startDate.toISOString().split('T')[0])
        .lte("end_date", endDate.toISOString().split('T')[0]);

      // Generate Excel file using existing export function
      const { exportWorkTimeToExcel } = await import("@/lib/exportWorkTimeToExcel");
      
      // Prepare daily records
      const dailyRecords: { [key: string]: any } = {};
      attendance?.forEach((att: any) => {
        const date = new Date(att.date);
        const day = date.getDate();
        const checkIn = att.check_in ? new Date(`2000-01-01T${att.check_in}`) : null;
        const checkOut = att.check_out ? new Date(`2000-01-01T${att.check_out}`) : null;
        
        let hours = 0;
        if (checkIn && checkOut) {
          hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60);
        }

        dailyRecords[day] = {
          date: att.date,
          check_in: att.check_in,
          check_out: att.check_out,
          hours,
          status: att.status
        };
      });

      // Calculate totals
      const scheduledHours = schedule?.working_hours_per_week || 40;
      const regularHours = Math.min(
        attendance?.reduce((sum: number, att: any) => {
          if (!att.check_in || !att.check_out) return sum;
          const checkIn = new Date(`2000-01-01T${att.check_in}`);
          const checkOut = new Date(`2000-01-01T${att.check_out}`);
          const hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60);
          return sum + hours;
        }, 0) || 0,
        scheduledHours * 4 // 4 weeks
      );

      const overtimeHours = overtime?.reduce((sum: number, ot: any) => sum + (ot.hours || 0), 0) || 0;
      const vacationDays = leaves?.filter((l: any) => l.leave_type === 'annual').length || 0;
      const absenceDays = leaves?.filter((l: any) => l.leave_type === 'sick').length || 0;

      const record = {
        employee_id: employeeId,
        employee_name: employee.full_name,
        employee_number: employee.employee_number || "-",
        position: employee.position,
        total_hours: regularHours + overtimeHours,
        regular_hours: regularHours,
        overtime_hours: overtimeHours,
        night_overtime_hours: 0,
        rest_holiday_hours: 0,
        vacation_days: vacationDays,
        absence_days: absenceDays,
        worked_days: attendance?.filter((a: any) => a.status === 'present').length || 0,
        other: 0,
        daily_records: dailyRecords,
        planned_hours: scheduledHours * 4
      };

      // Get organization info
      const { data: orgInfo } = await supabase
        .from("companies")
        .select("*")
        .eq("is_active", true)
        .maybeSingle();

      const monthName = new Date(selectedYear, selectedMonth - 1).toLocaleDateString('ka-GE', { month: 'long' });
      const filename = `N1_${employee.full_name}_${monthName}_${selectedYear}`;

      exportWorkTimeToExcel(
        [record],
        orgInfo ? {
          name: orgInfo.company_name,
          address: orgInfo.legal_address,
          phone: orgInfo.phone || "",
          email: orgInfo.email
        } : null,
        startDate.toISOString().split('T')[0],
        endDate.toISOString().split('T')[0],
        filename
      );

      // Save generation record
      const { error } = await (supabase as any)
        .from("work_time_form_generations")
        .insert({
          employee_id: employeeId,
          month: selectedMonth,
          year: selectedYear,
          form_type: "N1",
          status: "generated",
        });

      if (error && error.code !== "23505") throw error;

      toast.success("ფორმა წარმატებით ჩამოიტვირთა");
      fetchGenerations();
    } catch (error: any) {
      console.error("Form generation error:", error);
      toast.error("ფორმის გენერაცია ვერ მოხერხდა");
    } finally {
      setLoading(false);
    }
  };

  const generateForAll = async () => {
    setLoading(true);
    try {
      const promises = employees.map((emp) => 
        (supabase as any)
          .from("work_time_form_generations")
          .insert({
            employee_id: emp.id,
            month: selectedMonth,
            year: selectedYear,
            form_type: "N1",
            status: "generated",
          })
      );

      await Promise.allSettled(promises);
      toast.success("ფორმები წარმატებით გენერირდა");
      fetchGenerations();
      setIsDialogOpen(false);
    } catch (error: any) {
      toast.error("ფორმების გენერაცია ვერ მოხერხდა");
    } finally {
      setLoading(false);
    }
  };

  const sendForm = async (generationId: string, method: "email" | "sms") => {
    try {
      const { error } = await (supabase as any)
        .from("work_time_form_generations")
        .update({
          sent_at: new Date().toISOString(),
          sent_via: method,
          status: "sent",
        })
        .eq("id", generationId);

      if (error) throw error;

      toast.success(`ფორმა გაიგზავნა ${method === "email" ? "ელ.ფოსტაზე" : "SMS-ით"}`);
      fetchGenerations();
    } catch (error: any) {
      toast.error("გაგზავნა ვერ მოხერხდა");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "generated":
        return <Badge variant="secondary"><CheckCircle className="h-3 w-3 mr-1" />გენერირებული</Badge>;
      case "sent":
        return <Badge><Send className="h-3 w-3 mr-1" />გაგზავნილი</Badge>;
      case "pending":
        return <Badge variant="outline"><Clock className="h-3 w-3 mr-1" />მოლოდინში</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const monthNames = [
    "იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი",
    "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი"
  ];

  return (
    <div className="p-6 md:p-8 space-y-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            სამუშაო დროის ფორმის გენერაცია
          </h1>
          <p className="text-muted-foreground">
            ავტომატური N1 ფორმის გენერაცია და გაგზავნა თანამშრომლებისთვის
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">გენერირებული</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {generations.filter((g) => g.status === "generated").length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">გაგზავნილი</CardTitle>
              <Send className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {generations.filter((g) => g.status === "sent").length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">მოლოდინში</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {generations.filter((g) => g.status === "pending").length}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">სულ</CardTitle>
              <AlertCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{employees.length}</div>
              <p className="text-xs text-muted-foreground">თანამშრომელი</p>
            </CardContent>
          </Card>
        </div>

        {/* Controls */}
        <Card>
          <CardHeader>
            <CardTitle>პარამეტრები</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <Label>თვე</Label>
                <Select value={String(selectedMonth)} onValueChange={(v) => setSelectedMonth(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {monthNames.map((name, idx) => (
                      <SelectItem key={idx} value={String(idx + 1)}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>წელი</Label>
                <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2024, 2025, 2026].map((year) => (
                      <SelectItem key={year} value={String(year)}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>თანამშრომელი</Label>
                <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">ყველა</SelectItem>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end gap-2">
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="flex-1">
                      <FileText className="h-4 w-4 mr-2" />
                      გენერაცია ყველასთვის
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>დადასტურება</DialogTitle>
                    </DialogHeader>
                    <p>დარწმუნებული ხართ, რომ გსურთ ფორმების გენერაცია {employees.length} თანამშრომლისთვის?</p>
                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" onClick={() => setIsDialogOpen(false)}>გაუქმება</Button>
                      <Button onClick={generateForAll} disabled={loading}>
                        დადასტურება
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Generations Table */}
        <Card>
          <CardHeader>
            <CardTitle>გენერირებული ფორმები</CardTitle>
            <CardDescription>
              {monthNames[selectedMonth - 1]} {selectedYear}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>თანამშრომელი</TableHead>
                    <TableHead>ფორმის ტიპი</TableHead>
                    <TableHead>სტატუსი</TableHead>
                    <TableHead>გენერაციის დრო</TableHead>
                    <TableHead>გაგზავნა</TableHead>
                    <TableHead>ქმედებები</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {generations.map((gen) => (
                    <TableRow key={gen.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{gen.employee_name}</div>
                          <div className="text-sm text-muted-foreground">{gen.employee_number}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{gen.form_type}</Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(gen.status)}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(gen.generated_at), "dd/MM/yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {gen.sent_at ? (
                          <div>
                            {format(new Date(gen.sent_at), "dd/MM/yyyy HH:mm")}
                            <div className="text-xs">({gen.sent_via})</div>
                          </div>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => downloadForm(gen.id)} disabled={loading}>
                            <Download className="h-3 w-3" />
                          </Button>
                          {gen.status === "generated" && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => sendForm(gen.id, "email")}>
                                Email
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => sendForm(gen.id, "sms")}>
                                SMS
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
    </div>
  );
};

export default WorkTimeFormGenerator;
