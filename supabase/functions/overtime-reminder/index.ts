import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

interface AttendanceRecord {
  id: string;
  employee_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  break_duration: number | null;
  employee: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface WorkSchedule {
  work_hours_per_day: number;
}

interface ShiftSchedule {
  start_time: string;
  end_time: string;
  break_duration: number | null;
}

Deno.serve(withSafeErrors('overtime-reminder', withCronRunLog("overtime-reminder", async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('Starting overtime reminder check...');

    // Get date range for the last 7 days
    const endDateStr = tbilisiNow().date;
    const startDateStr = addDays(endDateStr, -7);

    // Fetch attendance records with check-in and check-out
    const { data: attendanceData, error: attendanceError } = await supabase
      .from('attendance')
      .select(`
        id,
        employee_id,
        date,
        check_in,
        check_out,
        break_duration,
        employees!inner(id, full_name, email)
      `)
      .gte('date', startDateStr)
      .lte('date', endDateStr)
      .eq('status', 'present')
      .not('check_in', 'is', null)
      .not('check_out', 'is', null);

    if (attendanceError) {
      console.error('Error fetching attendance:', attendanceError);
      throw attendanceError;
    }

    console.log(`Found ${attendanceData?.length || 0} attendance records`);

    const notifications = [];

    for (const attendance of attendanceData || []) {
      const att = attendance as any;
      
      // Calculate worked hours
      const checkIn = new Date(att.check_in);
      const checkOut = new Date(att.check_out);
      const totalMinutes = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60);
      const breakMinutes = att.break_duration || 0;
      const workedHours = (totalMinutes - breakMinutes) / 60;

      // Get employee's work schedule
      const { data: workSchedule } = await supabase
        .from('work_schedules')
        .select('work_hours_per_day')
        .eq('employee_id', att.employee_id)
        .maybeSingle();

      // Get shift schedule for this date
      const { data: shiftSchedule } = await supabase
        .from('shift_schedules')
        .select('start_time, end_time, break_duration')
        .eq('employee_id', att.employee_id)
        .eq('schedule_date', att.date)
        .maybeSingle();

      // Calculate scheduled hours
      let scheduledHours = 8; // default
      if (shiftSchedule) {
        const [startHour, startMin] = shiftSchedule.start_time.split(':').map(Number);
        const [endHour, endMin] = shiftSchedule.end_time.split(':').map(Number);
        const startMinutes = startHour * 60 + startMin;
        const endMinutes = endHour * 60 + endMin;
        const shiftMinutes = endMinutes - startMinutes - (shiftSchedule.break_duration || 0);
        scheduledHours = shiftMinutes / 60;
      } else if (workSchedule) {
        scheduledHours = workSchedule.work_hours_per_day || 8;
      }

      // Check if worked hours exceed scheduled hours
      const overtimeHours = workedHours - scheduledHours;
      
      if (overtimeHours > 0.5) { // More than 30 minutes overtime
        // Check if there's an overtime request for this date
        const { data: overtimeRequest } = await supabase
          .from('overtime_requests')
          .select('id, status')
          .eq('employee_id', att.employee_id)
          .eq('work_date', att.date)
          .maybeSingle();

        if (!overtimeRequest) {
          // No overtime request exists - create notification
          const { error: notificationError } = await supabase
            .from('notifications')
            .insert({
              user_id: att.employee_id,
              title: 'დაუდასტურებელი ზეგანაკვეთური საათები',
              message: `თქვენ გაქვთ დაუდასტურებელი ზეგანაკვეთური ${overtimeHours.toFixed(1)} საათი ${att.date} თარიღისთვის. გთხოვთ შექმნათ ზეგანაკვეთურის მოთხოვნა.`,
              type: 'warning',
              read: false,
              action_url: '/overtime-requests'
            });

          if (!notificationError) {
            notifications.push({
              employee_id: att.employee_id,
              employee_name: att.employees.full_name,
              date: att.date,
              overtime_hours: overtimeHours.toFixed(1)
            });
          }
        }
      }
    }

    console.log(`Created ${notifications.length} overtime reminders`);

    return new Response(
      JSON.stringify({
        success: true,
        reminders_created: notifications.length,
        notifications
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in overtime reminder function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
})));
