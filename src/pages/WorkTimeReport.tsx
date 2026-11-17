import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, Calendar, Search, Loader2, FileSpreadsheet, Info, Clock } from "lucide-react";
import { ReportPageShell } from "@/components/reports/ReportPageShell";
import { useWorkTimeData } from "@/hooks/useWorkTimeData";
import { exportWorkTimeToExcel } from "@/lib/exportWorkTimeToExcel";
import { exportDetailedWorkTimeToExcel } from "@/lib/exportDetailedWorkTimeToExcel";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";
import { useBranchFilter } from "@/hooks/useBranchFilter";


interface Department {
  id: string;
  name: string;
}

export default function WorkTimeReport() {
  const { toast } = useToast();
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [selectedDepartment, setSelectedDepartment] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [departments, setDepartments] = useState<Department[]>([]);
  const [confirmations, setConfirmations] = useState<Record<string, { confirmed_at: string; total_hours: number } | undefined>>({});

  const startDate = `${selectedMonth}-01`;
  const endDate = new Date(
    parseInt(selectedMonth.split('-')[0]),
    parseInt(selectedMonth.split('-')[1]),
    0
  ).toISOString().split('T')[0];

  const branchId = useBranchFilter();
  const { records, loading } = useWorkTimeData(startDate, endDate, selectedDepartment, "all", branchId);

  useEffect(() => {
    const fetchConfirmations = async () => {
      const [year, month] = selectedMonth.split('-').map(Number);
      const { data } = await supabase
        .from("attendance_confirmations")
        .select("employee_id, confirmed_at, total_hours")
        .eq("period_year", year)
        .eq("period_month", month);
      const map: Record<string, { confirmed_at: string; total_hours: number }> = {};
      (data || []).forEach((c: any) => {
        map[c.employee_id] = { confirmed_at: c.confirmed_at, total_hours: Number(c.total_hours) };
      });
      setConfirmations(map);
    };
    fetchConfirmations();
  }, [selectedMonth]);



  useEffect(() => {
    fetchDepartments();
  }, []);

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
      toast({
        title: "შეცდომა",
        description: "დეპარტამენტების ჩატვირთვა ვერ მოხერხდა",
        variant: "destructive",
      });
    }
  };

  const getDaysInMonth = () => {
    const year = parseInt(selectedMonth.split('-')[0]);
    const month = parseInt(selectedMonth.split('-')[1]);
    const daysInMonth = new Date(year, month, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const day = i + 1;
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    });
  };

  const filteredRecords = records.filter((record) => {
    const matchesDepartment = selectedDepartment === "all" || record.department === selectedDepartment;
    const matchesSearch = record.employee_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.employee_number.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesDepartment && matchesSearch;
  });

  const handleExportToExcel = () => {
    const success = exportWorkTimeToExcel(
      filteredRecords,
      null,
      startDate,
      endDate,
      `სამუშაო_დროის_ანგარიში_${selectedMonth}`
    );

    if (success) {
      toast({
        title: "ექსპორტი წარმატებულია",
        description: "ანგარიში ჩამოიტვირთა Excel ფორმატში",
      });
    } else {
      toast({
        title: "შეცდომა",
        description: "ექსპორტი ვერ განხორციელდა",
        variant: "destructive",
      });
    }
  };

  const handleExportDetailed = () => {
    const success = exportDetailedWorkTimeToExcel(
      filteredRecords,
      null,
      startDate,
      endDate,
      `დეტალური_ანგარიში_${selectedMonth}`
    );

    if (success) {
      toast({
        title: "დეტალური ექსპორტი წარმატებულია",
        description: "დეტალური ანგარიში ჩამოიტვირთა Excel ფორმატში",
      });
    } else {
      toast({
        title: "შეცდომა",
        description: "ექსპორტი ვერ განხორციელდა",
        variant: "destructive",
      });
    }
  };

  return (
    <ReportPageShell
      title="სამუშაო დროის ანგარიში"
      description="დეტალური ანგარიში თანამშრომლების სამუშაო დროის შესახებ"
      icon={Clock}
      gradient="from-blue-400 via-indigo-500 to-purple-500"
      shadow="shadow-indigo-500/30"
      actions={
        <>
          <Button
            onClick={handleExportToExcel}
            disabled={loading || filteredRecords.length === 0}
            className="gap-2"
            variant="outline"
            size="lg"
          >
            <Download className="h-4 w-4" />
            სტანდარტული
          </Button>
          <Button
            onClick={handleExportDetailed}
            disabled={loading || filteredRecords.length === 0}
            size="lg"
            className="gap-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 shadow-lg"
          >
            <FileSpreadsheet className="h-4 w-4" />
            დეტალური
          </Button>
        </>
      }
    >

      <Card className="border-border/50 bg-muted/30">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <div className="space-y-1 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">რა არის წარმოდგენილი ამ გვერდზე?</p>
              <p>ეს გვერდი აჩვენებს თანამშრომლების სამუშაო დროის დეტალურ ანგარიშს არჩეული თვისთვის:</p>
              <p><strong>ფილტრები</strong> - აირჩიეთ თვე და დეპარტამენტი მონაცემების გასაფილტრად</p>
              <p><strong>⏰ სამუშაო საათები</strong> - ყოველდღიური შემოსვლა/გასვლა, ნამუშევარი საათები და შესვენებები</p>
              <p><strong>ზეგანაკვეთური</strong> - ნორმის ზემოთ ნამუშევარი საათების ავტომატური გამოთვლა</p>
              <p><strong>სტანდარტული ექსპორტი</strong> - მოკლე ანგარიშის ჩამოტვირთვა Excel-ში</p>
              <p><strong>დეტალური ექსპორტი</strong> - სრული ანგარიში დღეების მიხედვით Excel-ში</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            ფილტრები
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">თვე</label>
              <Input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">დეპარტამენტი</label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder="აირჩიეთ დეპარტამენტი" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">ყველა</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.id} value={dept.name}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">ძებნა</label>
              <Input
                placeholder="სახელი ან თანამშრომლის #"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            სამუშაო დროის ცხრილი
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="rounded-md border overflow-auto max-h-[600px]">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 sticky top-0 z-10">
                  <tr>
                    <th className="p-3 text-left font-semibold border-r sticky left-0 bg-muted/50 z-20 min-w-[180px]">
                      თანამშრომელი
                    </th>
                    <th className="p-3 text-left font-semibold border-r min-w-[150px]">პოზიცია</th>
                    <th className="p-3 text-left font-semibold border-r min-w-[120px]">დეპარტამენტი</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[80px]">ჯამური</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[100px]">რეგულარული</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[110px]">ზეგანაკვეთური</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[80px]">ღამის</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[150px]">
                      დასვენება/დღესასწაული
                    </th>
                    <th className="p-3 text-center font-semibold border-r min-w-[120px]">ხელფასიანი დეკრეტული</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[130px]">უხელფასო დეკრეტული</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[100px]">მივლინება</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[130px]">უქმე დღის მივლინება</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[120px]">მივლინების ჯამი</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[130px]">ღამე ნამუშევარი საათები</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[160px]">დასვენების დღეებში ნამუშევარი</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[160px]">ანაზღაურებადი მოცდენილი</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[180px]">არაანაზღაურებადი მოცდენილი</th>
                    <th className="p-3 text-center font-semibold border-r min-w-[140px]">დადასტურებული</th>
                    {getDaysInMonth().map((date) => {
                      const day = date.split('-')[2];
                      return (
                        <th key={date} className="p-2 text-center font-semibold border-r min-w-[60px]">
                          {day}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => {
                    return (
                      <tr key={record.employee_id} className="border-t hover:bg-muted/30 transition-colors">
                        <td className="p-3 border-r sticky left-0 bg-background z-10 font-medium">
                          {record.employee_name}
                        </td>
                        <td className="p-3 border-r text-sm">{record.position}</td>
                        <td className="p-3 border-r text-sm">{record.department}</td>
                        <td className="p-3 text-center border-r font-semibold text-primary">
                          {record.total_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm">
                          {record.regular_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-orange-600">
                          {record.overtime_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-purple-600">
                          {record.night_overtime_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-blue-600">
                          {record.rest_holiday_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-green-600">
                          {record.paid_maternity_leave_days}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-gray-600">
                          {record.unpaid_maternity_leave_days}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-indigo-600">
                          {record.business_trip_days}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-pink-600">
                          {record.weekend_business_trip_days}
                        </td>
                        <td className="p-3 text-center border-r text-sm font-semibold text-indigo-700">
                          {record.total_business_trip_days}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-purple-600">
                          {record.night_work_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-cyan-600">
                          {record.rest_day_work_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-emerald-600">
                          {record.paid_overtime_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm text-amber-600">
                          {record.unpaid_overtime_hours.toFixed(1)}
                        </td>
                        <td className="p-3 text-center border-r text-sm">
                          {confirmations[record.employee_id] ? (
                            <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400 font-medium">
                              ✓ {new Date(confirmations[record.employee_id]!.confirmed_at).toLocaleDateString("ka-GE")}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </td>
                        {getDaysInMonth().map((date) => {
                          const dayRecord = record.daily_records[date];
                          const hours = dayRecord?.hours || 0;
                          return (
                            <td 
                              key={date} 
                              className={`p-2 text-center border-r text-sm ${
                                hours > 0 ? 'bg-green-50 dark:bg-green-950' : 'bg-gray-50 dark:bg-gray-900'
                              }`}
                            >
                              {hours > 0 ? hours.toFixed(1) : (dayRecord as any)?.symbol || '-'}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredRecords.length === 0 && !loading && (
                <div className="text-center py-12 text-muted-foreground">
                  <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>მონაცემები არ მოიძებნა</p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </ReportPageShell>
  );
}
