import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { tbilisiNow, addDays, monthEnd } from "../_shared/tbilisiTime.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.76.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

Deno.serve(withSafeErrors('check-missing-schedules', withCronRunLog("check-missing-schedules", async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    const today = tbilisiNow().date

    // Get all active employees
    const { data: employees, error: empError } = await supabase
      .from('employees')
      .select('id, full_name, department, user_id')
      .eq('status', 'active')

    if (empError) throw empError

    // Get all active work schedules and shift schedules
    const { data: workSchedules, error: wsError } = await supabase
      .from('work_schedules')
      .select('employee_id, effective_from, effective_to')
      .or(`effective_to.gte.${today},effective_to.is.null`)
      .lte('effective_from', today)

    if (wsError) throw wsError

    const { data: shiftSchedules, error: ssError } = await supabase
      .from('shift_schedules')
      .select('employee_id, shift_date')
      .gte('shift_date', today)

    if (ssError) throw ssError

    // Find employees without schedules
    const employeesWithSchedules = new Set([
      ...workSchedules.map((ws: any) => ws.employee_id),
      ...shiftSchedules.map((ss: any) => ss.employee_id)
    ])

    const employeesWithoutSchedules = employees.filter(
      (emp: any) => !employeesWithSchedules.has(emp.id)
    )

    console.log(`Found ${employeesWithoutSchedules.length} employees without schedules`)

    // Create notifications for managers
    const notificationsToCreate: any[] = []


    // Also notify admins and HR managers
    const { data: adminUsers, error: adminError } = await supabase.rpc('get_users_by_role', {
      role_name: 'admin'
    })

    const { data: hrUsers, error: hrError } = await supabase.rpc('get_users_by_role', {
      role_name: 'hr_manager'
    })

    if (!adminError && adminUsers) {
      for (const admin of adminUsers) {
        if (employeesWithoutSchedules.length > 0) {
          notificationsToCreate.push({
            user_id: admin.id,
            title: 'გრაფიკის გაფრთხილება',
            message: `${employeesWithoutSchedules.length} თანამშრომელს არ აქვს მინიჭებული სამუშაო გრაფიკი`,
            type: 'warning',
            related_entity: 'work_schedules',
            is_read: false
          })
        }
      }
    }

    if (!hrError && hrUsers) {
      for (const hr of hrUsers) {
        if (employeesWithoutSchedules.length > 0) {
          notificationsToCreate.push({
            user_id: hr.id,
            title: 'გრაფიკის გაფრთხილება',
            message: `${employeesWithoutSchedules.length} თანამშრომელს არ აქვს მინიჭებული სამუშაო გრაფიკი`,
            type: 'warning',
            related_entity: 'work_schedules',
            is_read: false
          })
        }
      }
    }

    // Insert notifications
    if (notificationsToCreate.length > 0) {
      const { error: notifError } = await supabase
        .from('notifications')
        .insert(notificationsToCreate)

      if (notifError) throw notifError

      console.log(`Created ${notificationsToCreate.length} notifications`)
    }

    return new Response(
      JSON.stringify({
        success: true,
        employeesWithoutSchedules: employeesWithoutSchedules.length,
        notificationsCreated: notificationsToCreate.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})));
