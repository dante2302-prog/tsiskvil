import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.76.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

interface Employee {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  late_arrival_sms: boolean | null;
}

interface WorkSchedule {
  employee_id: string;
  schedule_type: string;
  start_time: string;
}

interface Attendance {
  employee_id: string;
  check_in: string;
}

// Function to send SMS via CloudSMS.ge
async function sendLateSMS(supabaseUrl: string, supabaseServiceKey: string, phone: string, employeeName: string): Promise<boolean> {
  try {
    const message = 'გთხოვთ დააფიქსიროთ დაგვიანების მიზეზი';
    
    const response = await fetch(`${supabaseUrl}/functions/v1/send-cloudsms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: phone,
        message: message,
        urgent: true,
      }),
    });

    if (response.ok) {
      console.log(`SMS sent successfully via CloudSMS to ${employeeName} (${phone})`);
      return true;
    } else {
      const errorData = await response.json();
      console.error(`Failed to send SMS to ${employeeName}:`, errorData);
      return false;
    }
  } catch (error) {
    console.error(`Error sending SMS to ${employeeName}:`, error);
    return false;
  }
}

Deno.serve(withSafeErrors('auto-lateness-check', withCronRunLog("auto-lateness-check", async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('Starting automatic lateness check...');

    const today = tbilisiNow().date;
    const currentTime = new Date();
    
    // Get all active employees with phone and SMS settings
    const { data: employees, error: empError } = await supabase
      .from('employees')
      .select('id, full_name, email, phone, late_arrival_sms')
      .eq('status', 'active');

    if (empError) {
      console.error('Error fetching employees:', empError);
      throw empError;
    }

    console.log(`Found ${employees?.length || 0} active employees`);

    // Get work schedules for all employees
    const { data: schedules, error: schedError } = await supabase
      .from('work_schedules')
      .select('employee_id, schedule_type, start_time')
      .lte('effective_from', today)
      .or(`effective_to.is.null,effective_to.gte.${today}`);

    if (schedError) {
      console.error('Error fetching schedules:', schedError);
      throw schedError;
    }

    console.log(`Found ${schedules?.length || 0} active schedules`);

    // Get today's attendance records
    const { data: attendanceRecords, error: attError } = await supabase
      .from('attendance')
      .select('employee_id, check_in')
      .eq('date', today)
      .not('check_in', 'is', null);

    if (attError) {
      console.error('Error fetching attendance:', attError);
      throw attError;
    }

    console.log(`Found ${attendanceRecords?.length || 0} attendance records for today`);

    // Check for existing lateness records today to avoid duplicates
    const { data: existingLateness, error: lateError } = await supabase
      .from('lateness_records')
      .select('employee_id')
      .eq('date', today);

    if (lateError) {
      console.error('Error fetching existing lateness records:', lateError);
      throw lateError;
    }

    const existingLatenessIds = new Set(existingLateness?.map(r => r.employee_id) || []);
    console.log(`Found ${existingLatenessIds.size} existing lateness records for today`);

    let latenessRecordsToInsert = [];
    let smsSentCount = 0;

    // Process each employee
    for (const employee of employees || []) {
      // Skip if already has a lateness record today
      if (existingLatenessIds.has(employee.id)) {
        continue;
      }

      // Find employee's schedule
      const schedule = schedules?.find(s => s.employee_id === employee.id);
      if (!schedule || !schedule.start_time) {
        console.log(`No schedule found for employee ${employee.full_name}`);
        continue;
      }

      // Find employee's attendance
      const attendance = attendanceRecords?.find(a => a.employee_id === employee.id);
      
      // If no attendance record, employee didn't check in yet
      if (!attendance) {
        console.log(`No attendance for ${employee.full_name} - they may still be coming`);
        continue;
      }

      // Parse scheduled time (format: HH:MM:SS or HH:MM)
      const scheduledTimeParts = schedule.start_time.split(':');
      const scheduledMinutes = parseInt(scheduledTimeParts[0]) * 60 + parseInt(scheduledTimeParts[1]);

      // Parse actual check-in time
      const checkInTime = new Date(attendance.check_in);
      const checkInTb = tbilisiNow(checkInTime);
      const actualMinutes = checkInTb.hour * 60 + checkInTb.minute;

      // Calculate lateness
      const minutesLate = actualMinutes - scheduledMinutes;

      // If late (more than 0 minutes), create lateness record and send SMS
      if (minutesLate > 0) {
        console.log(`Employee ${employee.full_name} is late by ${minutesLate} minutes`);
        
        latenessRecordsToInsert.push({
          employee_id: employee.id,
          date: today,
          scheduled_time: schedule.start_time,
          actual_time: `${checkInTb.hour.toString().padStart(2, '0')}:${checkInTb.minute.toString().padStart(2, '0')}:00`,
          minutes_late: minutesLate,
          reason: 'ავტომატურად დაფიქსირებული',
          notes: 'სისტემის მიერ ავტომატურად შექმნილი ჩანაწერი',
        });

        // Send SMS if employee has phone and SMS notifications enabled
        if (employee.phone && employee.late_arrival_sms !== false) {
          const smsSent = await sendLateSMS(supabaseUrl, supabaseServiceKey, employee.phone, employee.full_name);
          if (smsSent) {
            smsSentCount++;
          }
        } else {
          console.log(`Skipping SMS for ${employee.full_name}: phone=${employee.phone}, late_arrival_sms=${employee.late_arrival_sms}`);
        }
      }
    }

    // Insert lateness records if any
    if (latenessRecordsToInsert.length > 0) {
      const { error: insertError } = await supabase
        .from('lateness_records')
        .insert(latenessRecordsToInsert);

      if (insertError) {
        console.error('Error inserting lateness records:', insertError);
        throw insertError;
      }

      console.log(`Successfully created ${latenessRecordsToInsert.length} lateness records`);
    } else {
      console.log('No lateness records to create');
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Lateness check completed. Created ${latenessRecordsToInsert.length} records. Sent ${smsSentCount} SMS notifications.`,
        recordsCreated: latenessRecordsToInsert.length,
        smsSent: smsSentCount,
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Error in auto-lateness-check:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorDetails = error instanceof Error ? error.toString() : String(error);
    
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        details: errorDetails,
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
})));
