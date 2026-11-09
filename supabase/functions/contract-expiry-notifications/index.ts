import { withSafeErrors } from '../_shared/safeErrors.ts';
import { insertNotificationsOnce, dedupeKey } from "../_shared/notifyOnce.ts";
import { tbilisiNow, addDays } from "../_shared/tbilisiTime.ts";
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

serve(withSafeErrors('contract-expiry-notifications', withCronRunLog("contract-expiry-notifications", async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const tbToday = tbilisiNow().date;
    const notificationPeriods = [60, 30, 15, 7];
    let totalNotifications = 0;

    for (const days of notificationPeriods) {
      const targetDateStr = addDays(tbToday, days);

      // Find contracts expiring in exactly 'days' days
      const { data: expiringContracts, error: contractsError } = await supabase
        .from('contracts')
        .select(`
          id,
          contract_number,
          end_date,
          employee_id
        `)
        .eq('end_date', targetDateStr);

      if (contractsError) {
        console.error('Error fetching contracts:', contractsError);
        continue;
      }

      if (!expiringContracts || expiringContracts.length === 0) continue;

      const notifications: (Record<string, unknown> & { dedupe_key: string })[] = [];

      for (const contract of expiringContracts) {
        // Get employee details
        const { data: employee } = await supabase
          .from('employees')
          .select('id, first_name, last_name, user_id, department_id')
          .eq('id', contract.employee_id)
          .single();

        if (!employee) continue;

        const employeeName = `${employee.first_name} ${employee.last_name}`;
        
        let messageKa = '';

        if (days === 60) {
          messageKa = `თანამშრომლის ${employeeName} ხელშეკრულება ამოიწურება 60 დღეში (${contract.end_date}). გთხოვთ წინასწარ დაგეგმოთ განახლება.`;
        } else if (days === 30) {
          messageKa = `თანამშრომლის ${employeeName} ხელშეკრულება ამოიწურება 30 დღეში (${contract.end_date}). გთხოვთ მოამზადოთ ახალი ხელშეკრულება.`;
        } else if (days === 15) {
          messageKa = `თანამშრომლის ${employeeName} ხელშეკრულება ამოიწურება 15 დღეში (${contract.end_date}). გთხოვთ შეასრულოთ ხელშეკრულების განახლება.`;
        } else if (days === 7) {
          messageKa = `გაფრთხილება! თანამშრომლის ${employeeName} ხელშეკრულება ამოიწურება 7 დღეში (${contract.end_date})! სასწრაფოდ განაახლეთ ხელშეკრულება.`;
        }

        // Notification for the employee
        if (employee.user_id) {
          notifications.push({
            user_id: employee.user_id,
            title: days === 7 ? 'გაფრთხილება: ხელშეკრულების ვადის გასვლა' : 'ხელშეკრულების ვადის გასვლა',
            message: messageKa,
            type: days === 7 ? 'warning' : 'info',
            link: `/employee-profile`,
            dedupe_key: dedupeKey('contract-expiry', `d${days}`, contract.id, employee.user_id, tbToday),
          });
        }

        // Get department manager
        if (employee.department_id) {
          const { data: department } = await supabase
            .from('departments')
            .select('manager_id')
            .eq('id', employee.department_id)
            .single();

          if (department?.manager_id) {
            const { data: manager } = await supabase
              .from('employees')
              .select('user_id')
              .eq('id', department.manager_id)
              .single();

            if (manager?.user_id) {
              notifications.push({
                user_id: manager.user_id,
                title: days === 7 ? 'გაფრთხილება: ხელშეკრულების ვადის გასვლა' : 'ხელშეკრულების ვადის გასვლა',
                message: messageKa,
                type: days === 7 ? 'warning' : 'info',
                link: `/employees/${employee.id}`,
                dedupe_key: dedupeKey('contract-expiry', `d${days}`, contract.id, manager.user_id, tbToday),
              });
            }
          }
        }
      }

      // Notification for HR managers and admins
      const { data: hrUsers } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['admin', 'hr_manager']);

      if (hrUsers && expiringContracts.length > 0) {
        const contractList = expiringContracts.map(c => c.contract_number || c.id).join(', ');
        for (const hrUser of hrUsers) {
          notifications.push({
            user_id: hrUser.user_id,
            title: `${expiringContracts.length} ხელშეკრულება ამოიწურება ${days} დღეში`,
            message: `ხელშეკრულებები: ${contractList}`,
            type: days === 7 ? 'warning' : 'info',
            link: `/employees`,
            dedupe_key: dedupeKey('contract-expiry', `hr-d${days}`, 'summary', hrUser.user_id, tbToday),
          });
        }
      }

      if (notifications.length > 0) {
        const { error: notifError } = await insertNotificationsOnce(supabase, notifications);

        if (notifError) {
          console.error('Error inserting notifications:', notifError);
        } else {
          totalNotifications += notifications.length;
          console.log(`Created ${notifications.length} notifications for contracts expiring in ${days} days`);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Contract expiry notifications sent successfully`,
        notifications_created: totalNotifications,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in contract-expiry-notifications function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
})));
