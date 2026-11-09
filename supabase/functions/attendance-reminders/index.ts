import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

serve(withSafeErrors('attendance-reminders', withCronRunLog("attendance-reminders", async (req) => {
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

    // Schedule-driven reminders, idempotent per Tbilisi date.
    const IN_TITLE = "შეხსენება - დასწრების აღრიცხვა";
    const OUT_TITLE = "შეხსენება - გასვლის აღრიცხვა";
    const GRACE_MIN = 15;
    const nowMin = currentHour * 60 + tb.minute;
    const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };

    const [{ data: schedules }, { data: todayAttendance }, { data: sentToday }] = await Promise.all([
      supabase.from("work_schedules").select("employee_id, start_time, end_time")
        .lte("effective_from", today).or(`effective_to.is.null,effective_to.gte.${today}`),
      supabase.from("attendance").select("employee_id, check_out").eq("date", today),
      supabase.from("notifications").select("user_id, title")
        .in("title", [IN_TITLE, OUT_TITLE]).gte("created_at", `${today}T00:00:00+04:00`),
    ]);

    const schedMap = new Map((schedules || []).map(s => [s.employee_id, s]));
    const attMap = new Map((todayAttendance || []).map(a => [a.employee_id, a]));
    const sent = new Set((sentToday || []).map(n => `${n.user_id}|${n.title}`));

    for (const employee of activeEmployees) {
      const s = schedMap.get(employee.id);
      if (!s?.start_time || !employee.user_id) continue; // no schedule today → no reminder
      const att = attMap.get(employee.id);
      if (!att && nowMin >= toMin(s.start_time) + GRACE_MIN && !sent.has(`${employee.user_id}|${IN_TITLE}`)) {
        notifications.push({ user_id: employee.user_id, title: IN_TITLE,
          message: "გთხოვთ, ჩაირიცხოთ სამსახურში მოსვლა", type: "reminder", read: false });
      }
      if (att && !att.check_out && s.end_time && nowMin >= toMin(s.end_time)
          && !sent.has(`${employee.user_id}|${OUT_TITLE}`)) {
        notifications.push({ user_id: employee.user_id, title: OUT_TITLE,
          message: "გთხოვთ, ჩაირიცხოთ სამსახურიდან გასვლა", type: "reminder", read: false });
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
})));
