import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

serve(withCronRunLog("attendance-reminders", async (req) => {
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
    const currentHour = tb.hour;
    const today = tb.date;

    // Get active employees with user_id
    const { data: activeEmployees, error: employeesError } = await supabase
      .from("employees")
      .select("id, user_id, full_name")
      .eq("status", "active")
      .not("user_id", "is", null);

    if (employeesError) {
      console.error("Error fetching employees:", employeesError);
      throw employeesError;
    }

    if (!activeEmployees || activeEmployees.length === 0) {
      return new Response(
        JSON.stringify({ message: "No active employees found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const notifications: any[] = [];

    // Morning reminder (9 AM) - Check-in reminder
    if (currentHour === 9) {
      const { data: todayAttendance } = await supabase
        .from("attendance")
        .select("employee_id")
        .eq("date", today);

      const checkedInEmployeeIds = new Set(todayAttendance?.map(a => a.employee_id) || []);

      for (const employee of activeEmployees) {
        if (!checkedInEmployeeIds.has(employee.id) && employee.user_id) {
          notifications.push({
            user_id: employee.user_id,
            title: "შეხსენება - დასწრების აღრიცხვა",
            message: "გთხოვთ, ჩაირიცხოთ სამსახურში მოსვლა",
            type: "reminder",
            read: false,
          });
        }
      }
    }

    // Evening reminder (6 PM) - Check-out reminder
    if (currentHour === 18) {
      const { data: todayAttendance } = await supabase
        .from("attendance")
        .select("employee_id, check_out")
        .eq("date", today);

      const employeesNeedCheckOut = todayAttendance?.filter(a => !a.check_out) || [];
      const needCheckOutIds = new Set(employeesNeedCheckOut.map(a => a.employee_id));

      for (const employee of activeEmployees) {
        if (needCheckOutIds.has(employee.id) && employee.user_id) {
          notifications.push({
            user_id: employee.user_id,
            title: "შეხსენება - გასვლის აღრიცხვა",
            message: "გთხოვთ, ჩაირიცხოთ სამსახურიდან გასვლა",
            type: "reminder",
            read: false,
          });
        }
      }
    }

    // Insert notifications
    if (notifications.length > 0) {
      const { error: notificationError } = await supabase
        .from("notifications")
        .insert(notifications);

      if (notificationError) {
        console.error("Error creating notifications:", notificationError);
        throw notificationError;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        reminders_sent: notifications.length,
        time: now.toISOString(),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in attendance-reminders function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
}));
