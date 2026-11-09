import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";
import { decideAutoCheckout, GRACE_MINUTES, FALLBACK_HOURS } from "./decide.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

type Shift = { start: string; end: string };

// Runs every 30 minutes. Closes open check-ins only after shift end + grace
// (overnight shifts end the next day), or after 16 hours as a hard fallback.
// Idempotent: only rows with check_out IS NULL are ever touched.
serve(withSafeErrors('auto-checkout', withCronRunLog("auto-checkout", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const tb = tbilisiNow();
    const today = tb.date;
    const nowTime = `${String(tb.hour).padStart(2, "0")}:${String(tb.minute).padStart(2, "0")}`;
    const fromDate = addDays(today, -2);

    const { data: open, error: attError } = await supabase
      .from("attendance")
      .select("id, employee_id, check_in, date")
      .gte("date", fromDate)
      .lte("date", today)
      .is("check_out", null)
      .not("check_in", "is", null)
      .is("deleted_at", null);
    if (attError) throw attError;
    if (!open?.length) return json({ success: true, auto_checked_out: 0, time: new Date().toISOString() });

    const employeeIds = [...new Set(open.map((a) => a.employee_id))];
    const [{ data: employees }, { data: shifts }, { data: schedules }] = await Promise.all([
      supabase.from("employees").select("id, full_name, user_id, custom_start_time, custom_end_time").in("id", employeeIds),
      supabase.from("shift_schedules").select("employee_id, shift_date, start_time, end_time")
        .in("employee_id", employeeIds).gte("shift_date", fromDate).lte("shift_date", today),
      supabase.from("work_schedules").select("employee_id, start_time, end_time, effective_from, effective_to")
        .in("employee_id", employeeIds),
    ]);

    const empMap = new Map((employees ?? []).map((e) => [e.id, e]));
    const shiftFor = (employeeId: string, date: string): Shift | null => {
      const s = shifts?.find((x) => x.employee_id === employeeId && x.shift_date === date);
      if (s?.start_time && s?.end_time) return { start: s.start_time, end: s.end_time };
      const w = schedules?.find((x) => x.employee_id === employeeId && x.effective_from <= date && (!x.effective_to || x.effective_to >= date));
      if (w?.start_time && w?.end_time) return { start: w.start_time, end: w.end_time };
      const e = empMap.get(employeeId);
      if (e?.custom_start_time && e?.custom_end_time) return { start: e.custom_start_time, end: e.custom_end_time };
      return null;
    };

    const closed: string[] = [];
    const notifications: Record<string, unknown>[] = [];
    const auditLogs: Record<string, unknown>[] = [];

    for (const rec of open) {
      const employee = empMap.get(rec.employee_id);
      if (!employee) continue;
      const shift = shiftFor(rec.employee_id, rec.date);
      const d = decideAutoCheckout(rec.date, rec.check_in, shift, today, nowTime);
      if (!d.close) continue;

      const note = d.reason === "shift_end"
        ? `ავტომატური გამოსვლა - გასვლა არ დაფიქსირდა. გრაფიკის დასრულება: ${d.shiftEnd}`
        : `ავტომატური გამოსვლა - ${FALLBACK_HOURS} საათზე მეტი ღია დასწრება, გრაფიკი ვერ მოიძებნა ან ჯერ არ დასრულებულა`;

      const { data: updated, error: updateError } = await supabase
        .from("attendance")
        .update({ check_out: d.checkOut, check_out_method: "auto", notes: note })
        .eq("id", rec.id)
        .is("check_out", null) // race-safe: never overwrite a real check-out
        .select("id");
      if (updateError || !updated?.length) continue;

      closed.push(rec.employee_id);
      if (employee.user_id) {
        notifications.push({
          user_id: employee.user_id,
          title: "ავტომატური გასვლის აღრიცხვა",
          message: d.reason === "shift_end"
            ? `თქვენი გასვლა ავტომატურად დაფიქსირდა ${d.shiftEnd}-ზე, რადგან ცვლის დასრულებიდან ${GRACE_MINUTES} წუთში არ დააფიქსირეთ გასვლა.`
            : `თქვენი ღია დასწრება (${rec.date}) ავტომატურად დაიხურა ${FALLBACK_HOURS} საათის შემდეგ. გთხოვთ გადაამოწმოთ HR-თან.`,
          type: "warning",
        });
      }
      auditLogs.push({
        action_type: "auto_checkout",
        resource_type: "attendance",
        resource_id: rec.id,
        status: "success",
        risk_level: "medium",
        details: { employee_id: rec.employee_id, date: rec.date, reason: d.reason, auto_checkout_time: d.checkOut, shift },
      });
    }

    if (notifications.length) {
      const { error } = await supabase.from("notifications").insert(notifications);
      if (error) console.error("auto-checkout notifications failed");
    }
    if (auditLogs.length) {
      const { error } = await supabase.from("audit_logs").insert(auditLogs);
      if (error) console.error("auto-checkout audit failed");
    }

    return json({ success: true, auto_checked_out: closed.length, time: new Date().toISOString() });
  } catch (error) {
    console.error("Error in auto-checkout function:", error);
    return json({ error: "Internal error" }, 500);
  }
})));
