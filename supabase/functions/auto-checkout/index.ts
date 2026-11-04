import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

serve(withCronRunLog("auto-checkout", async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const now = new Date();
    const tb = tbilisiNow(now);
    const today = tb.date;
    const currentTimeStr = `${String(tb.hour).padStart(2, '0')}:${String(tb.minute).padStart(2, '0')}`; // Asia/Tbilisi

    console.log(`Auto-checkout running at ${now.toISOString()}, Georgian time: ${currentTimeStr}`);

    // Get attendance records without check_out for today
    const { data: openAttendance, error: attError } = await supabase
      .from("attendance")
      .select("id, employee_id, check_in, date")
      .in("date", [addDays(today, -1), today])
      .is("check_out", null)
      .not("check_in", "is", null);

    if (attError) {
      console.error("Error fetching open attendance:", attError);
      throw attError;
    }

    if (!openAttendance || openAttendance.length === 0) {
      return new Response(
        JSON.stringify({ message: "No open attendance records found", time: now.toISOString() }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get employee IDs to fetch their schedules
    const employeeIds = [...new Set(openAttendance.map(a => a.employee_id))];

    // Get employees with their custom end times
    const { data: employees, error: empError } = await supabase
      .from("employees")
      .select("id, full_name, user_id, custom_end_time")
      .in("id", employeeIds);

    if (empError) {
      console.error("Error fetching employees:", empError);
      throw empError;
    }

    const employeeMap = new Map(employees?.map(e => [e.id, e]) || []);

    const autoCheckedOut: string[] = [];
    const notifications: any[] = [];
    const auditLogs: any[] = [];

    for (const record of openAttendance) {
      const employee = employeeMap.get(record.employee_id);
      if (!employee) continue;

      const endTime = employee.custom_end_time || "18:00"; // Default 18:00

      // Parse end time and add 1 hour
      const [endHour, endMinute] = endTime.split(":").map(Number);
      const autoCheckoutHour = endHour + 1;
      const autoCheckoutTime = `${String(autoCheckoutHour).padStart(2, '0')}:${String(endMinute).padStart(2, '0')}`;

      // Compare current Georgian time with auto-checkout time
      // Past-day records are always past shift end + grace.
      if (record.date < today || currentTimeStr >= autoCheckoutTime) {
        // Auto check-out at the schedule end time (not current time)
        const checkOutTime = `${endTime}:00`;
        
        const { error: updateError } = await supabase
          .from("attendance")
          .update({
            check_out: checkOutTime,
            check_out_method: "auto",
            notes: `ავტომატური გამოსვლა - თანამშრომელმა არ დააფიქსირა გასვლა. გრაფიკის დასრულების დრო: ${endTime}`,
          })
          .eq("id", record.id);

        if (updateError) {
          console.error(`Error auto-checking out ${record.employee_id}:`, updateError);
          continue;
        }

        autoCheckedOut.push(record.employee_id);
        console.log(`Auto-checked out employee ${employee.full_name} (schedule end: ${endTime})`);

        // Create notification for the employee
        if (employee.user_id) {
          notifications.push({
            user_id: employee.user_id,
            title: "ავტომატური გასვლის აღრიცხვა",
            message: `თქვენი გასვლა ავტომატურად დაფიქსირდა ${endTime}-ზე, რადგან სამუშაო დროის დასრულებიდან 1 საათის განმავლობაში არ დააფიქსირეთ გასვლა.`,
            type: "warning",
            read: false,
          });
        }

        // Create audit log
        auditLogs.push({
          action_type: "auto_checkout",
          resource_type: "attendance",
          resource_id: record.id,
          status: "success",
          risk_level: "medium",
          details: {
            employee_id: record.employee_id,
            employee_name: employee.full_name,
            scheduled_end_time: endTime,
            auto_checkout_time: checkOutTime,
            reason: "Employee did not check out within 1 hour after schedule end",
          },
        });
      }
    }

    // Insert notifications
    if (notifications.length > 0) {
      const { error: notifError } = await supabase
        .from("notifications")
        .insert(notifications);
      if (notifError) console.error("Error creating notifications:", notifError);
    }

    // Insert audit logs
    if (auditLogs.length > 0) {
      const { error: auditError } = await supabase
        .from("audit_logs")
        .insert(auditLogs);
      if (auditError) console.error("Error creating audit logs:", auditError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        auto_checked_out: autoCheckedOut.length,
        employees: autoCheckedOut,
        time: now.toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in auto-checkout function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));
