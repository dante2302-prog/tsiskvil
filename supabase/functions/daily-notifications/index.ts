import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { dedupeKey, insertNotificationsOnce } from "../_shared/notifyOnce.ts";
import { buildEmployeeReminderNotifications } from "../_shared/employeeReminderNotifications.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

serve(withSafeErrors('daily-notifications', withCronRunLog("daily-notifications", async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const today = new Date();
    const tb = tbilisiNow(today);
    const currentMonth = tb.month; // 1-12
    const currentDay = tb.day;

    console.log(`Running daily notifications check for ${today.toISOString()}`);

    // Check for birthdays (matching month and day)
    const { data: birthdayEmployees, error: birthdayError } = await supabase
      .from('employees')
      .select('id, full_name, date_of_birth')
      .eq('status', 'active')
      .not('date_of_birth', 'is', null);

    if (birthdayError) {
      console.error('Error fetching birthday employees:', birthdayError);
    } else if (birthdayEmployees) {
      const birthdaysToday = birthdayEmployees.filter(emp => {
        if (!emp.date_of_birth) return false;
        const [, m, d] = String(emp.date_of_birth).slice(0, 10).split('-').map(Number);
        return m === currentMonth && d === currentDay;
      });

      console.log(`Found ${birthdaysToday.length} birthdays today`);

      for (const employee of birthdaysToday) {
        const birthDate = new Date(employee.date_of_birth);
        const age = tb.year - Number(String(employee.date_of_birth).slice(0, 4));
        
        await insertNotificationsOnce(supabase, [{
            title: `🎉 დაბადების დღე - ${employee.full_name}`,
            message: `გილოცავთ დაბადების ${age} წელს! გისურვებთ ჯანმრთელობას და წარმატებას!`,
            type: 'celebration',
            target_audience: 'all',
            created_by: null,
            dedupe_key: dedupeKey('daily-notifications', 'birthday', employee.id, 'all', tb.date),
          }]);
        
        console.log(`Created birthday notification for ${employee.full_name}`);
      }
    }

    // Check for new employees (hired in the last 24 hours)
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const { data: newEmployees, error: newError } = await supabase
      .from('employees')
      .select('id, full_name, position, department, hire_date')
      .gte('created_at', yesterday.toISOString())
      .eq('status', 'active');

    if (newError) {
      console.error('Error fetching new employees:', newError);
    } else if (newEmployees && newEmployees.length > 0) {
      console.log(`Found ${newEmployees.length} new employees`);

      for (const employee of newEmployees) {
        await insertNotificationsOnce(supabase, [{
            // Welcome is once per employee ever (window spans two Tbilisi dates).
            dedupe_key: dedupeKey('daily-notifications', 'new-employee', employee.id, 'all', 'once'),
            title: `👋 ახალი თანამშრომელი`,
            message: `გუნდს შემოუერთდა ${employee.full_name} - ${employee.position}${employee.department ? ` (${employee.department})` : ''}. კეთილი იყოს თქვენი მობრძანება!`,
            type: 'general',
            target_audience: 'all',
            created_by: null,
          }]);
        
        console.log(`Created new employee notification for ${employee.full_name}`);
      }
    }

    // Deliver due employee-profile reminders once per recipient and due timestamp.
    let reminderNotifications = 0;
    const { data: dueReminders, error: dueReminderError } = await supabase
      .from('employee_reminders')
      .select('id,employee_id,title,description,remind_at,created_by,employees!inner(full_name,user_id)')
      .eq('status', 'pending')
      .is('notification_sent_at', null)
      .lte('remind_at', today.toISOString())
      .order('remind_at', { ascending: true })
      .limit(200);

    if (dueReminderError) {
      console.error('Error fetching due employee reminders:', dueReminderError);
    } else {
      const { rows, notifiedReminderIds } = buildEmployeeReminderNotifications(dueReminders || []);
      const { error: reminderInsertError } = await insertNotificationsOnce(supabase, rows);
      if (reminderInsertError) {
        console.error('Error inserting employee reminder notifications:', reminderInsertError);
      } else if (notifiedReminderIds.length > 0) {
        const { error: reminderUpdateError } = await supabase
          .from('employee_reminders')
          .update({ notification_sent_at: new Date().toISOString() })
          .in('id', notifiedReminderIds);
        if (reminderUpdateError) {
          // The dedupe key prevents duplicates if a later run retries delivery tracking.
          console.error('Error marking employee reminders as notified:', reminderUpdateError);
        } else {
          reminderNotifications = rows.length;
        }
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        birthdays: birthdayEmployees?.length || 0,
        newEmployees: newEmployees?.length || 0,
        dueReminders: dueReminders?.length || 0,
        reminderNotifications,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in daily-notifications function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
})));
