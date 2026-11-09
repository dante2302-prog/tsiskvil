import { withSafeErrors } from '../_shared/safeErrors.ts';
import { withCronRunLog } from "../_shared/cronRunLog.ts";
import { requireCronAuth } from "../_shared/cronAuth.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
}

Deno.serve(withSafeErrors('calculate-attendance-points', withCronRunLog("calculate-attendance-points", async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const denied = await requireCronAuth(req, corsHeaders);
  if (denied) return denied;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    console.log('Starting attendance points calculation...')

    // Get previous month's date range
    const now = new Date()
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0)
    
    const startDate = lastMonth.toISOString().split('T')[0]
    const endDate = lastMonthEnd.toISOString().split('T')[0]
    const monthName = lastMonth.toLocaleDateString('ka-GE', { month: 'long', year: 'numeric' })

    console.log(`Checking attendance for period: ${startDate} to ${endDate}`)

    // Get all active employees
    const { data: employees, error: empError } = await supabase
      .from('employees')
      .select('id, full_name')
      .eq('status', 'active')

    if (empError) {
      console.error('Error fetching employees:', empError)
      throw empError
    }

    console.log(`Found ${employees?.length || 0} active employees`)

    const results = {
      processed: 0,
      awarded: 0,
      skipped: 0,
      details: [] as any[]
    }

    for (const employee of employees || []) {
      results.processed++

      // Check for any absences or lateness in the period
      const { data: attendance, error: attError } = await supabase
        .from('attendance')
        .select('id, status, check_in, lateness_justified')
        .eq('employee_id', employee.id)
        .gte('date', startDate)
        .lte('date', endDate)

      if (attError) {
        console.error(`Error fetching attendance for ${employee.full_name}:`, attError)
        continue
      }

      // Check if employee has perfect attendance
      const hasAbsence = attendance?.some(a => a.status === 'absent')
      const hasUnjustifiedLateness = attendance?.some(a => 
        a.status === 'late' && a.lateness_justified !== true
      )

      if (hasAbsence || hasUnjustifiedLateness) {
        console.log(`${employee.full_name}: Not eligible (absence or unjustified lateness)`)
        results.skipped++
        results.details.push({
          employee: employee.full_name,
          status: 'skipped',
          reason: hasAbsence ? 'გაცდენა' : 'დაუსაბუთებელი დაგვიანება'
        })
        continue
      }

      // Check if points already awarded for this month
      const { data: existingPoints } = await supabase
        .from('point_transactions')
        .select('id')
        .eq('employee_id', employee.id)
        .eq('reason_type', 'perfect_attendance')
        .ilike('reason', `%${monthName}%`)

      if (existingPoints && existingPoints.length > 0) {
        console.log(`${employee.full_name}: Already awarded for ${monthName}`)
        results.skipped++
        results.details.push({
          employee: employee.full_name,
          status: 'skipped',
          reason: 'უკვე მიღებულია ქულები'
        })
        continue
      }

      // Award points via central RPC (handles balance + audit + level)
      const pointsToAward = 50

      const { error: rpcError } = await supabase.rpc('award_points', {
        _employee_id: employee.id,
        _amount: pointsToAward,
        _reason_type: 'perfect_attendance',
        _reason: `იდეალური დასწრება - ${monthName}`,
        _reference_id: null,
      })

      if (rpcError) {
        console.error(`Error awarding points to ${employee.full_name}:`, rpcError)
        continue
      }


      console.log(`${employee.full_name}: Awarded ${pointsToAward} points`)
      results.awarded++
      results.details.push({
        employee: employee.full_name,
        status: 'awarded',
        points: pointsToAward
      })
    }

    console.log(`Calculation complete. Awarded: ${results.awarded}, Skipped: ${results.skipped}`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `დამუშავდა ${results.processed} თანამშრომელი. ქულები დაერიცხა: ${results.awarded}`,
        results 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    console.error('Error in calculate-attendance-points:', error)
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})));
