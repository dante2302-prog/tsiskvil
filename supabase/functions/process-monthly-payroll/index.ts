import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { getCaller, requireRole, AuthError } from '../_shared/authz.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Employee {
  id: string;
  full_name: string;
  salary: number;
  email: string;
  position: string;
  has_pension: boolean;
  date_of_birth: string | null;
  gender: string | null;
  branch_id: string | null;
}

interface OvertimeRequest {
  hours: number;
  overtime_type: string;
}

interface Compensation {
  amount: number;
  type: string;
}

interface PublicHoliday {
  holiday_date: string;
  overtime_multiplier: number;
}

interface Attendance {
  date: string;
  check_in: string;
  check_out: string;
  break_duration?: number;
}

Deno.serve(withSafeErrors('process-monthly-payroll', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let runId: string | null = null;
  let supabase: SupabaseClient | null = null;
  let targetMonth = 0;
  let targetYear = 0;

  try {
    console.log('Starting monthly payroll processing...');
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    supabase = createClient(supabaseUrl, supabaseKey);

    // Server-side authorization: only admin / central HR, or a trusted service (cron).
    let caller;
    try {
      caller = await getCaller(req, { allowService: true });
      requireRole(caller, ['admin', 'hr_manager']);
    } catch (e) {
      const status = e instanceof AuthError ? e.status : 401;
      return new Response(JSON.stringify({ success: false, error: status === 403 ? 'Forbidden' : 'Unauthorized' }), {
        status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get target month and year from request body, or use previous month
    const requestBody = await req.json().catch(() => ({}));
    // Actor comes from the verified token, never from the request body.
    const triggeredBy = caller.isService ? 'cron' : 'manual';
    const triggeredByUserId = caller.userId;

    if (requestBody.month !== undefined || requestBody.year !== undefined) {
      const m = Number(requestBody.month), y = Number(requestBody.year);
      if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y < 2000 || y > 2100) {
        return new Response(JSON.stringify({ success: false, error: 'Invalid month/year' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      targetMonth = m;
      targetYear = y;
      console.log(`Using provided month/year: ${targetMonth}/${targetYear}`);
    } else {
      const now = new Date();
      const targetDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      targetMonth = targetDate.getMonth() + 1;
      targetYear = targetDate.getFullYear();
      console.log(`Using previous month: ${targetMonth}/${targetYear}`);
    }
    
    console.log(`Processing payroll for ${targetMonth}/${targetYear}`);

    // Prevent concurrent duplicate runs for the same period.
    const { data: activeRun } = await supabase
      .from('payroll_runs')
      .select('id')
      .eq('month', targetMonth)
      .eq('year', targetYear)
      .eq('status', 'running')
      .gte('started_at', new Date(Date.now() - 30 * 60 * 1000).toISOString())
      .maybeSingle();
    if (activeRun) {
      return new Response(JSON.stringify({ success: false, error: 'Payroll already running for this period' }), {
        status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create payroll run record (history)
    const { data: runRecord, error: runError } = await supabase
      .from('payroll_runs')
      .insert({
        month: targetMonth,
        year: targetYear,
        status: 'running',
        triggered_by: triggeredBy,
        triggered_by_user_id: triggeredByUserId,
      })
      .select('id')
      .single();
    
    if (runError) {
      console.error('Error creating run record:', runError);
    } else {
      runId = runRecord?.id ?? null;
      console.log(`Created payroll run record: ${runId}`);
    }


    // No longer need to fetch templates separately - will fetch with work schedules

    // Fetch all active employees
    const { data: employees, error: empError } = await supabase
      .from('employees')
      .select('id, full_name, salary, email, position, has_pension, date_of_birth, gender, branch_id')
      .eq('status', 'active');

    if (empError) {
      console.error('Error fetching employees:', empError);
      throw empError;
    }

    console.log(`Found ${employees?.length || 0} active employees`);

    // Get public holidays for the month
    const startDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;
    const endDate = new Date(targetYear, targetMonth, 0).toISOString().split('T')[0];

    const { data: holidays, error: holidaysError } = await supabase
      .from('public_holidays')
      .select('holiday_date, overtime_multiplier')
      .eq('is_active', true)
      .gte('holiday_date', startDate)
      .lte('holiday_date', endDate);

    if (holidaysError) {
      console.error('Error fetching holidays:', holidaysError);
    }

    const holidayDates = new Set(holidays?.map(h => h.holiday_date) || []);
    const holidayMultiplier = new Map((holidays ?? []).map(h => [h.holiday_date, Number(h.overtime_multiplier) > 0 ? Number(h.overtime_multiplier) : 1.5]));
    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
    console.log(`Found ${holidayDates.size} public holidays in the month`);

    // Hourly-rate divisor: company setting (fixed 160 or calendar-month weekdays minus holidays)
    const { data: companyCfg } = await supabase
      .from('companies').select('hourly_rate_method').eq('is_active', true).limit(1).maybeSingle();
    const rateMethod = companyCfg?.hourly_rate_method === 'calendar_month' ? 'calendar_month' : 'fixed_160';
    let monthNormHours = 160;
    if (rateMethod === 'calendar_month') {
      const days = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
      let wd = 0;
      for (let d = 1; d <= days; d++) {
        const dow = new Date(Date.UTC(targetYear, targetMonth - 1, d)).getUTCDay();
        const iso = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (dow !== 0 && dow !== 6 && !holidayDates.has(iso)) wd++;
      }
      monthNormHours = wd * 8 || 160;
    }

    const payrollRecords = [];
    const { data: finalizedRows, error: finalizedError } = await supabase.from('payroll')
      .select('employee_id').eq('month', targetMonth).eq('year', targetYear).in('status', ['approved', 'paid']);
    if (finalizedError) throw finalizedError;
    const finalized = new Set((finalizedRows ?? []).map(row => row.employee_id));
    let skipped = 0;
    const skippedEmployees: { employee_id: string; full_name: string; reason: 'negative_amount' }[] = [];

    // Process each employee
    for (const employee of employees as Employee[]) {
      if (finalized.has(employee.id)) { skipped++; continue; }
      console.log(`Processing payroll for ${employee.full_name}...`);
      
      // Fetch employee's work schedule WITH template data
      const { data: workSchedule } = await supabase
        .from('work_schedules')
        .select(`
          *,
          schedule_templates (
            id,
            schedule_type,
            weekly_hours,
            start_time,
            end_time,
            break_duration,
            work_days
          )
        `)
        .eq('employee_id', employee.id)
        .lte('effective_from', endDate)
        .or(`effective_to.is.null,effective_to.gte.${startDate}`)
        .order('effective_from', { ascending: false })
        .limit(1)
        .single();
      
      if (!workSchedule?.schedule_templates) {
        console.log(`No work schedule found for ${employee.full_name}`);
        continue;
      }

      const template = workSchedule.schedule_templates;
      // Use schedule-specific times if available, otherwise template times
      const effectiveStartTime = workSchedule?.start_time || template.start_time;
      const effectiveEndTime = workSchedule?.end_time || template.end_time;
      const effectiveBreakDuration = workSchedule?.break_duration ?? template.break_duration;
      
      // Calculate daily working hours - support ALL schedule types
      let workingHoursPerDay = 8; // Default
      
      if (effectiveStartTime && effectiveEndTime) {
        const startTime = new Date(`2000-01-01T${effectiveStartTime}`);
        const endTime = new Date(`2000-01-01T${effectiveEndTime}`);
        const totalMinutes = (endTime.getTime() - startTime.getTime()) / (1000 * 60);
        const breakMinutes = effectiveBreakDuration || 0;
        workingHoursPerDay = (totalMinutes - breakMinutes) / 60;
      } else if (template.weekly_hours && template.work_days) {
        const workDaysCount = Array.isArray(template.work_days) ? template.work_days.length : 5;
        workingHoursPerDay = template.weekly_hours / workDaysCount;
      }
      
      const monthlyWorkingHours = monthNormHours; // კომპანიის პარამეტრი: 160 ან კალენდარული ნორმა
      
      const baseSalary = employee.salary || 0;
      const hourlyRate = baseSalary / monthlyWorkingHours;
      
      let totalBonuses = 0;
      let totalDeductions = 0;
      let overtimeHours = 0;
      let holidayOvertimeHours = 0;

      // Fetch approved overtime requests for comparison
      const { data: overtimeRequests } = await supabase
        .from('overtime_requests')
        .select('work_date, hours, overtime_type')
        .eq('employee_id', employee.id)
        .eq('status', 'approved')
        .gte('work_date', startDate)
        .lte('work_date', endDate);

      // Create a set of dates with approved overtime requests
      const approvedOvertimeDates = new Set(
        (overtimeRequests || []).map((req: any) => req.work_date)
      );

      let paidOvertimeHours = 0;
      let unpaidOvertimeHours = 0;

      let holidayOvertimeBonus = 0;
      // Calculate actual worked hours from attendance
      const { data: attendance } = await supabase
        .from('attendance')
        .select('date, check_in, check_out, break_duration')
        .eq('employee_id', employee.id)
        .gte('date', startDate)
        .lte('date', endDate)
        .not('check_in', 'is', null)
        .not('check_out', 'is', null);

      if (attendance) {
        for (const att of attendance as Attendance[]) {
          const attDate = att.date;
          
          // Check if it's a holiday
          if (holidayDates.has(attDate)) {
            // Calculate hours worked on holiday
            const checkIn = new Date(`2000-01-01T${att.check_in}`);
            const checkOut = new Date(`2000-01-01T${att.check_out}`);
            const totalMinutes = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60);
            const breakMinutes = att.break_duration || 0;
            const actualHours = Math.max(0, (totalMinutes - breakMinutes) / 60);
            holidayOvertimeHours += actualHours;
            holidayOvertimeBonus += actualHours * hourlyRate * (holidayMultiplier.get(attDate) ?? 1.5);
            continue;
          }
          
          // Check if it's a weekend
          const date = new Date(attDate);
          const dayOfWeek = date.getDay();
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          
          if (!isWeekend && att.check_in && att.check_out) {
            // Calculate actual worked hours
            const checkIn = new Date(`2000-01-01T${att.check_in}`);
            const checkOut = new Date(`2000-01-01T${att.check_out}`);
            const totalMinutes = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60);
            const breakMinutes = att.break_duration || 0;
            const actualHours = Math.max(0, (totalMinutes - breakMinutes) / 60);
            
            // Calculate overtime (hours beyond regular working day)
            const dailyOvertimeHours = Math.max(0, actualHours - workingHoursPerDay);
            
            if (dailyOvertimeHours > 0) {
              // Check if this date has an approved overtime request
              if (approvedOvertimeDates.has(attDate)) {
                paidOvertimeHours += dailyOvertimeHours;
              } else {
                unpaidOvertimeHours += dailyOvertimeHours;
              }
            }
          }
        }
        
        overtimeHours = paidOvertimeHours + unpaidOvertimeHours;
        console.log(`  Paid overtime hours: ${paidOvertimeHours}`);
        console.log(`  Unpaid overtime hours: ${unpaidOvertimeHours}`);
        console.log(`  Holiday overtime hours: ${holidayOvertimeHours}`);
      }

      // Calculate overtime bonuses (Georgian Labor Code)
      // მუხ. 27 - სტანდარტული ზეგანაკვეთური 125%
      const paidOvertimeBonus = paidOvertimeHours * hourlyRate * 1.25;
      
      // მუხ. 30 - უქმე დღეები 150%
      
      totalBonuses += paidOvertimeBonus + holidayOvertimeBonus;
      
      console.log(`  Paid overtime bonus (125%): ${paidOvertimeBonus}`);
      console.log(`  Unpaid overtime (not paid): ${unpaidOvertimeHours} hours`);
      console.log(`  Holiday overtime bonus (150%): ${holidayOvertimeBonus}`);

      // Fetch benefit plan deductions for this employee
      const { data: benefitEnrollments } = await supabase
        .from('benefit_enrollments')
        .select('benefit_plans(employee_contribution)')
        .eq('employee_id', employee.id)
        .eq('status', 'active');

      let benefitsDeduction = 0;
      if (benefitEnrollments) {
        benefitsDeduction = benefitEnrollments.reduce((sum: number, enrollment: any) => {
          return sum + (enrollment.benefit_plans?.employee_contribution || 0);
        }, 0);
        if (benefitsDeduction > 0) {
          totalDeductions += benefitsDeduction;
          console.log(`  Benefits deduction: ${benefitsDeduction}`);
        }
      }

      // Calculate gross salary
      const grossSalary = baseSalary + totalBonuses;

      // Calculate pension contribution (2% employee + 2% employer)
      // Skip for males > 65 and females > 60
      let pensionApplicable = employee.has_pension;
      if (pensionApplicable && employee.date_of_birth) {
        const birthDate = new Date(employee.date_of_birth);
        const age = targetYear - birthDate.getFullYear();
        const gender = employee.gender?.toLowerCase();
        if ((gender === 'male' && age > 65) || (gender === 'female' && age > 60)) {
          pensionApplicable = false;
          console.log(`  Pension skipped (age: ${age}, gender: ${gender})`);
        }
      }

      if (pensionApplicable) {
        const pensionContribution = grossSalary * 0.02; // Employee contribution on gross
        totalDeductions += pensionContribution;
        console.log(`  Pension deduction: ${pensionContribution}`);

        // Pension writes happen atomically only after an eligible payroll write.
      }

      // Calculate income tax (20% flat on taxable income after pension)
      const pensionDeducted = pensionApplicable ? grossSalary * 0.02 : 0;
      const taxableIncome = grossSalary - pensionDeducted;
      if (taxableIncome > 0) {
        const incomeTax = taxableIncome * 0.20;
        totalDeductions += incomeTax;
        console.log(`  Income tax (20% on ${taxableIncome}): ${incomeTax}`);
      }

      // Calculate net salary
      const netSalary = grossSalary - totalDeductions;

      console.log(`  Base: ${baseSalary}, Bonuses: ${totalBonuses}, Deductions: ${totalDeductions}, Net: ${netSalary}`);

      if (round2(netSalary) < 0 || round2(baseSalary) < 0) {
        console.error(`  Skipping employee ${employee.id}: negative amount`);
        skippedEmployees.push({ employee_id: employee.id, full_name: employee.full_name, reason: 'negative_amount' });
        skipped++;
        continue;
      }
      // Create payroll record
      const record = {
        employee_id: employee.id,
        branch_id: employee.branch_id,
        month: targetMonth,
        year: targetYear,
        base_salary: round2(baseSalary),
        bonuses: round2(totalBonuses),
        deductions: round2(totalDeductions),
        gross_salary: round2(grossSalary),
        net_salary: round2(netSalary),
        overtime_hours: overtimeHours,
        holiday_overtime_hours: holidayOvertimeHours,
        status: 'pending',
        payment_date: null,
        notes: 'ავტომატურად გენერირებული ხელფასი'
      };
      const pension = pensionApplicable ? {
        payment_date: endDate, employee_contribution: grossSalary * 0.02,
        employer_contribution: grossSalary * 0.02, notes: 'ავტომატურად გენერირებული',
      } : null;
      // ON CONFLICT's guarded update locks the row, including concurrent approvals.
      const { data: saved, error: saveError } = await supabase.rpc('save_generated_payroll', {
        p_record: record, p_pension: pension,
      });
      if (saveError) throw saveError;
      if (saved) payrollRecords.push(record);
      else skipped++;
    }

    console.log(`Successfully processed ${payrollRecords.length}; skipped ${skipped} finalized payroll records`);

    // Calculate total net amount for run history
    const totalNet = payrollRecords.reduce((sum, r) => sum + (r.net_salary || 0), 0);

    // Send notifications to HR managers and admins
    const { data: hrUsers } = await supabase
      .from('user_roles')
      .select('user_id')
      .in('role', ['admin', 'hr_manager']);

    if (hrUsers && hrUsers.length > 0) {
      const notifications = hrUsers.map(hr => ({
        title: 'ხელფასები დამუშავდა',
        message: `${targetMonth}/${targetYear} თვის ხელფასები ავტომატურად დამუშავდა. სულ: ${payrollRecords.length} თანამშრომელი`,
        type: 'general',
        target_audience: 'specific',
        user_id: hr.user_id
      }));

      await supabase.from('notifications').insert(notifications);
      console.log('Notifications sent to HR managers and admins');
    }

    // Mark payroll run as completed
    if (runId) {
      await supabase
        .from('payroll_runs')
        .update({
          status: 'success',
          records_processed: payrollRecords.length,
          total_net_amount: totalNet,
          completed_at: new Date().toISOString(),
          duration_ms: Date.now() - startTime,
        })
        .eq('id', runId);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Successfully processed ${payrollRecords.length} payroll records for ${targetMonth}/${targetYear}`,
        records: payrollRecords.length,
        skipped,
        skipped_employees: skippedEmployees,
        run_id: runId,
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error processing payroll:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    // Mark payroll run as failed
    if (runId && supabase) {
      await supabase
        .from('payroll_runs')
        .update({
          status: 'failed',
          error_message: errorMessage,
          completed_at: new Date().toISOString(),
          duration_ms: Date.now() - startTime,
        })
        .eq('id', runId);
    } else if (supabase && targetMonth && targetYear) {
      // No run record yet — create a failed one for visibility
      await supabase.from('payroll_runs').insert({
        month: targetMonth,
        year: targetYear,
        status: 'failed',
        error_message: errorMessage,
        completed_at: new Date().toISOString(),
        duration_ms: Date.now() - startTime,
      });
    }

    return new Response(
      JSON.stringify({ 
        success: false,
        error: 'Internal error'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
}));