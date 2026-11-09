import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(withSafeErrors('compliance-check', withCronRunLog("compliance-check", async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const now = new Date();
    const tb = tbilisiNow(now);
    const startDate = `${tb.year}-${String(tb.month).padStart(2, "0")}-01`;
    const endDate = monthEnd(tb.year, tb.month);

    // Get active employees
    const { data: employees } = await supabase
      .from("employees")
      .select("id, full_name, department, position, user_id, salary, date_of_birth, is_pension_payer, status")
      .eq("status", "active");

    if (!employees || employees.length === 0) {
      return new Response(JSON.stringify({ message: "No active employees" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get attendance records for current month
    const { data: attendanceRecords } = await supabase
      .from("attendance")
      .select("employee_id, date, check_in, check_out, overtime_hours, status")
      .gte("date", startDate)
      .lte("date", endDate)
      .is("deleted_at", null);

    const violations: Array<{
      employee_id: string;
      employee_name: string;
      type: string;
      details: string;
      severity: string;
    }> = [];

    // Group attendance by employee
    const attendanceByEmployee = new Map<string, any[]>();
    (attendanceRecords || []).forEach((rec: any) => {
      const list = attendanceByEmployee.get(rec.employee_id) || [];
      list.push(rec);
      attendanceByEmployee.set(rec.employee_id, list);
    });

    for (const emp of employees) {
      const records = attendanceByEmployee.get(emp.id) || [];
      if (records.length === 0) continue;

      // Calculate total hours worked
      let totalHours = 0;
      const sortedRecords = records
        .filter((r: any) => r.check_in && r.check_out)
        .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

      sortedRecords.forEach((r: any) => {
        const checkIn = new Date(r.check_in);
        const checkOut = new Date(r.check_out);
        const hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60);
        totalHours += hours;
      });

      const weeksInPeriod = Math.max(1, Math.ceil(records.length / 5));
      const avgWeeklyHours = totalHours / weeksInPeriod;

      // Check 40h/week violation
      if (avgWeeklyHours > 40) {
        violations.push({
          employee_id: emp.id,
          employee_name: emp.full_name,
          type: "work_hours_40h",
          details: `საშუალო კვირეული: ${avgWeeklyHours.toFixed(1)} სთ (ლიმიტი: 40 სთ)`,
          severity: avgWeeklyHours > 48 ? "critical" : "high",
        });
      }

      // Check 48h/week absolute limit
      if (avgWeeklyHours > 48) {
        violations.push({
          employee_id: emp.id,
          employee_name: emp.full_name,
          type: "work_hours_48h",
          details: `საშუალო კვირეული ზეგანაკვეთურით: ${avgWeeklyHours.toFixed(1)} სთ (აბსოლუტური ლიმიტი: 48 სთ)`,
          severity: "critical",
        });
      }

      // Check rest period between shifts (11h minimum)
      for (let i = 1; i < sortedRecords.length; i++) {
        const prevCheckOut = new Date(sortedRecords[i - 1].check_out);
        const currCheckIn = new Date(sortedRecords[i].check_in);
        const restHours = (currCheckIn.getTime() - prevCheckOut.getTime()) / (1000 * 60 * 60);

        if (restHours < 11 && restHours >= 0) {
          violations.push({
            employee_id: emp.id,
            employee_name: emp.full_name,
            type: "rest_period_11h",
            details: `${sortedRecords[i - 1].date} → ${sortedRecords[i].date}: დასვენება ${restHours.toFixed(1)} სთ (მინ. 11 სთ)`,
            severity: restHours < 8 ? "critical" : "high",
          });
          break; // Only report first violation per employee
        }
      }
    }

    // Pension compliance check
    const pensionViolations = employees.filter((emp: any) => {
      if (!emp.date_of_birth) return false;
      const birthYear = new Date(emp.date_of_birth).getFullYear();
      return birthYear >= 1984 && !emp.is_pension_payer;
    });

    pensionViolations.forEach((emp: any) => {
      violations.push({
        employee_id: emp.id,
        employee_name: emp.full_name,
        type: "pension_noncompliant",
        details: "1984+ დაბადებული, საპენსიო შენატანს არ იხდის",
        severity: "high",
      });
    });

    // Send notifications for critical violations
    if (violations.length > 0) {
      // Get admin/HR user IDs
      const { data: adminHrUsers } = await supabase
        .from("user_roles")
        .select("user_id")
        .in("role", ["admin", "hr_manager"]);

      const criticalViolations = violations.filter((v) => v.severity === "critical");
      const highViolations = violations.filter((v) => v.severity === "high");

      if (adminHrUsers && adminHrUsers.length > 0) {
        const message =
          `🚨 შრომის კანონმდებლობის compliance შემოწმება:\n` +
          `• კრიტიკული დარღვევები: ${criticalViolations.length}\n` +
          `• მაღალი რისკის დარღვევები: ${highViolations.length}\n` +
          `• სულ: ${violations.length} დარღვევა\n\n` +
          violations
            .slice(0, 5)
            .map((v) => `${v.employee_name}: ${v.details}`)
            .join("\n");

        for (const user of adminHrUsers) {
          await supabase.from("notifications").insert({
            title: "⚠️ შრომის კანონმდებლობის დარღვევები აღმოჩენილია",
            message,
            type: "general",
            target_audience: "specific",
            user_id: user.user_id,
            link: "/compliance-dashboard",
          });
        }
      }
    }

    // Save compliance snapshot
    const workHourViolations = violations.filter((v) => v.type === "work_hours_40h").length;
    const overtimeViolations = violations.filter((v) => v.type === "work_hours_48h").length;
    const restViolations = violations.filter((v) => v.type === "rest_period_11h").length;
    const totalChecks = employees.length * 3; // 3 types of checks
    const score = totalChecks > 0 ? Math.round(((totalChecks - violations.length) / totalChecks) * 100) : 100;

    await supabase.from("compliance_snapshots").upsert(
      {
        snapshot_date: tb.date,
        department: "all",
        total_employees: employees.length,
        work_hour_violations: workHourViolations,
        overtime_violations: overtimeViolations,
        rest_period_violations: restViolations,
        pension_compliance_rate:
          employees.length > 0
            ? ((employees.length - pensionViolations.length) / employees.length) * 100
            : 100,
        overall_score: Math.max(0, Math.min(100, score)),
        details: { violations: violations.slice(0, 50) },
      },
      { onConflict: "snapshot_date,department" }
    );

    return new Response(
      JSON.stringify({
        success: true,
        violations_count: violations.length,
        critical: violations.filter((v) => v.severity === "critical").length,
        high: violations.filter((v) => v.severity === "high").length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Compliance check error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
})));
