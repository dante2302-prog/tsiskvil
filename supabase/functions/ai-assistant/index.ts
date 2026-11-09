import { withSafeErrors } from '../_shared/safeErrors.ts';
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkRateLimit, getClientIP, rateLimitResponse, getRateLimitHeaders, RATE_LIMITS } from "../_shared/rate-limiter.ts";

import { getCaller, authErrorResponse } from '../_shared/authz.ts';
import { canDecideLeave } from './leaveAuthorization.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

function validateQuestion(question: string): { valid: boolean; error?: string } {
  if (!question || typeof question !== 'string') {
    return { valid: false, error: "Question is required" };
  }
  if (question.length > 10000) {
    return { valid: false, error: "Question too long (max 10000 characters)" };
  }
  const injectionPatterns = [
    /ignore (all )?(previous|above) instructions/i,
    /disregard (all )?(previous|above)/i,
    /forget (all )?(previous|above)/i,
    /new instructions:/i,
    /system prompt:/i,
  ];
  for (const pattern of injectionPatterns) {
    if (pattern.test(question)) {
      console.log('Potential prompt injection detected');
      return { valid: false, error: "Invalid input detected" };
    }
  }
  return { valid: true };
}

// Detect if question is about employee data
function detectDataIntent(question: string): string[] {
  const q = question.toLowerCase();
  const intents: string[] = [];
  
  if (/ხელფას|salary|პეიროლ|payroll|გადახდ|გაიცა|დარიცხ|ანაზღაურება/.test(q)) intents.push('payroll');
  if (/ბონუს|bonus|პრემი|კომპენსაცი|წახალისება/.test(q)) intents.push('compensation');
  if (/შვებულებ|leave|vacation|დასვენებ|არყოფნ/.test(q)) intents.push('leave');
  if (/დასწრებ|attendance|გამოცხადებ|დაგვიან|აღრიცხვ/.test(q)) intents.push('attendance');
  if (/თანამშრომ|employee|პერსონალ|კადრ|სტაფ/.test(q)) intents.push('employees');
  if (/ტრენინგ|training|სწავლ|კურსი|განვითარებ/.test(q)) intents.push('training');
  if (/შეფასებ|evaluation|პერფორმანს|performance/.test(q)) intents.push('evaluations');
  if (/დავალებ|task|ამოცანა/.test(q)) intents.push('tasks');
  if (/კონტრაქტ|ხელშეკრულებ|contract/.test(q)) intents.push('contracts');
  if (/დეპარტამენტ|department|განყოფილებ/.test(q)) intents.push('departments');
  
  return intents;
}

// ==================== Copilot tool layer ====================
// Nina can perform real HR actions, not just answer questions.
const COPILOT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'create_leave_request',
      description: 'შექმნი შვებულების მოთხოვნას მიმდინარე მომხმარებლისთვის. გამოიყენე როცა მომხმარებელი ცხადად ითხოვს შვებულების აღებას და თარიღები ცნობილია.',
      parameters: {
        type: 'object',
        properties: {
          start_date: { type: 'string', description: 'დაწყების თარიღი YYYY-MM-DD' },
          end_date: { type: 'string', description: 'დასრულების თარიღი YYYY-MM-DD' },
          leave_type: { type: 'string', enum: ['paid', 'unpaid', 'sick', 'dayoff'], description: 'ტიპი: paid=წლიური/ხელფასიანი, unpaid=უხელფასო, sick=ავადმყოფობა, dayoff=თავისუფალი დღე' },
          reason: { type: 'string', description: 'მოკლე მიზეზი' },
        },
        required: ['start_date', 'end_date', 'leave_type'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'decide_leave_request',
      description: 'შვებულების მოთხოვნის დამტკიცება ან უარყოფა. მხოლოდ ადმინი/HR/ხელმძღვანელს შეუძლია. მოთხოვნის ID-ს მომხმარებელი იხსენიებს ან ჩამოთვლილია მონაცემებში.',
      parameters: {
        type: 'object',
        properties: {
          request_id: { type: 'string', description: 'leave_requests.id' },
          decision: { type: 'string', enum: ['approved', 'rejected'] },
          note: { type: 'string', description: 'შენიშვნა თანამშრომლისთვის' },
        },
        required: ['request_id', 'decision'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_task',
      description: 'ქმნის დავალებას. მხოლოდ ადმინი/HR/ხელმძღვანელს შეუძლია. თუ აღმასრულებლის სახელი ცნობილია, მიუთითე.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          assigned_to_name: { type: 'string', description: 'თანამშრომლის სრული სახელი (არასავალდებულო)' },
          due_date: { type: 'string', description: 'YYYY-MM-DD (არასავალდებულო)' },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
        },
        required: ['title'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_automation_rules',
      description: 'აშვებს ავტომატიზაციის წესებს ხელით (მაგ. ხელშეკრულების ვადის შეხსენებები). მხოლოდ ადმინი/HR-ს შეუძლია.',
      parameters: { type: 'object', properties: {} },
    },
  },
];

function canApprove(userRole: string): boolean {
  return userRole === 'admin' || userRole === 'hr_manager' || userRole === 'department_manager';
}

function canManageTasks(userRole: string): boolean {
  return userRole === 'admin' || userRole === 'hr_manager' || userRole === 'department_manager';
}

function calcDaysBetween(start: string, end: string): number {
  const s = new Date(start + 'T00:00:00');
  const e = new Date(end + 'T00:00:00');
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return 0;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

async function executeCopilotTool(
  toolName: string,
  args: any,
  ctx: { supabase: any; userClient: any; userId: string; userRole: string }
): Promise<{ ok: boolean; message: string }> {
  const { supabase, userClient, userId, userRole } = ctx;

  try {
    if (toolName === 'create_leave_request') {
      const { data: emp } = await supabase
        .from('employees')
        .select('id, branch_id')
        .eq('user_id', userId)
        .limit(1);
      const employee = emp && emp.length > 0 ? emp[0] : null;
      if (!employee) return { ok: false, message: 'თქვენი თანამშრომლის ჩანაწერი ვერ მოიძებნა.' };

      const days = calcDaysBetween(args.start_date, args.end_date);
      if (days <= 0) return { ok: false, message: 'თარიღები არასწორია.' };

      const raw = String(args.leave_type || '').toLowerCase();
      const ltCode =
        /წლიურ|ანაზღაურ|paid|annual|vacation/.test(raw) ? 'paid' :
        /უხელფასო|unpaid/.test(raw) ? 'unpaid' :
        /ავად|საავადმყოფო|sick|medic/.test(raw) ? 'sick' :
        /day\s*off|dayoff|თავისუფალი დღე/.test(raw) ? 'dayoff' : 'paid';

      const { error } = await supabase.from('leave_requests').insert({
        employee_id: employee.id,
        user_id: userId,
        leave_type: ltCode,
        start_date: args.start_date,
        end_date: args.end_date,
        reason: args.reason || null,
        status: 'pending',
        branch_id: employee.branch_id || null,
      });
      if (error) { console.error('Leave creation failed', error); return { ok: false, message: 'მოთხოვნის შექმნა ვერ მოხერხდა.' }; }
      return { ok: true, message: `შვებულების მოთხოვნა შეიქმნა: ${ltCode} ${args.start_date}–${args.end_date} (${days} დღე), სტატუსი: მოლოდინში.` };
    }

    if (toolName === 'decide_leave_request') {
      if (!canApprove(userRole)) return { ok: false, message: 'ამ მოქმედებისთვის საჭიროა ადმინის, HR-ის ან ხელმძღვანელის როლი.' };
      const { data: lr } = await userClient.from('leave_requests')
        .select('id, employee_id, user_id, start_date, end_date, status').eq('id', args.request_id).maybeSingle();
      if (!lr) return { ok: false, message: 'მოთხოვნა ვერ მოიძებნა.' };
      const { data: empRec } = await supabase.from('employees').select('user_id, full_name').eq('id', lr.employee_id).maybeSingle();
      const { data: callerEmployee } = await supabase.from('employees').select('id').eq('user_id', userId).maybeSingle();
      const { data: managesDepartment, error: managerError } = await userClient.rpc('is_department_manager_of', { _employee_id: lr.employee_id });
      if (!empRec || !canDecideLeave({ userId, role: userRole, applicantUserId: empRec.user_id ?? lr.user_id,
        callerEmployeeId: callerEmployee?.id ?? null, applicantEmployeeId: lr.employee_id,
        managesDepartment: !managerError && managesDepartment === true, status: lr.status, decision: args.decision })) {
        return { ok: false, message: 'ამ მოთხოვნის გადაწყვეტის უფლება არ გაქვთ.' };
      }
      const { data: changed, error } = await userClient.from('leave_requests')
        .update({ status: args.decision, approved_by: userId }).eq('id', args.request_id).eq('status', 'pending').select('id').maybeSingle();
      if (error || !changed) { console.error('Leave decision failed', error); return { ok: false, message: 'სტატუსის განახლება ვერ მოხერხდა.' }; }

      if (empRec?.user_id) {
        await supabase.from('notifications').insert({
          user_id: empRec.user_id,
          title: args.decision === 'approved' ? 'შვებულება დამტკიცდა' : 'შვებულება უარყოფილია',
          message: `${empRec.full_name}: ${lr.start_date} – ${lr.end_date}${args.note ? ' — ' + args.note : ''}`,
          type: 'workflow',
          is_read: false,
          link: '/leave-requests',
        });
      }
      return { ok: true, message: `მოთხოვნა ${args.decision === 'approved' ? 'დამტკიცდა' : 'უარყოფილია'}.` };
    }

    if (toolName === 'create_task') {
      if (!canManageTasks(userRole)) return { ok: false, message: 'დავალების შექმნა ამ როლს არ შეუძლია.' };
      let assignedTo: string | null = null;
      if (args.assigned_to_name) {
        const { data: matchEmp } = await supabase
          .from('employees')
          .select('id')
          .ilike('full_name', `%${args.assigned_to_name}%`)
          .limit(1);
        assignedTo = matchEmp && matchEmp.length > 0 ? matchEmp[0].id : null;
      }
      const { error } = await supabase.from('tasks').insert({
        title: args.title,
        description: args.description || null,
        task_type: 'other',
        status: 'submitted',
        priority: args.priority || 'medium',
        due_date: args.due_date || null,
        assigned_to: assignedTo,
      });
      if (error) { console.error('Task creation failed', error); return { ok: false, message: 'დავალების შექმნა ვერ მოხერხდა.' }; }
      return { ok: true, message: `დავალება შეიქმნა: ${args.title}${assignedTo ? ' (მინიჭებულია)' : ''}` };
    }

    if (toolName === 'run_automation_rules') {
      if (!(userRole === 'admin' || userRole === 'hr_manager')) return { ok: false, message: 'ავტომატიზაციის გაშვება მხოლოდ ადმინ/HR-ს შეუძლია.' };
      const { data, error } = await supabase.rpc('run_workflows_impl');
      if (error) { console.error('Automation failed', error); return { ok: false, message: 'გაშვება ვერ მოხერხდა.' }; }
      return { ok: true, message: `წესები გაშვებულია — შეიქმნა ${data?.actions_created ?? 0} მოქმედება.` };
    }

    return { ok: false, message: 'უცნობი მოქმედება.' };
  } catch (e: any) {
    console.error('Assistant tool failed', e);
    return { ok: false, message: 'მოთხოვნა ვერ შესრულდა.' };
  }
}

async function fetchEmployeeData(supabase: any, userId: string, userRole: string, intents: string[]) {
  let dataContext = "";
  
  if (intents.length === 0) return dataContext;
  
  const isAdmin = userRole === 'admin' || userRole === 'hr_manager';
  
  try {
    // Get current user's employee record
    const { data: currentEmployee } = await supabase
      .from('employees')
      .select('id, full_name, department, position')
      .eq('user_id', userId)
      .single();

    // EMPLOYEES summary
    if (intents.includes('employees') || intents.includes('departments')) {
      if (isAdmin) {
        const { data: empStats } = await supabase
          .from('employees')
          .select('id, status, department')
          .is('deleted_at', null);
        
        if (empStats) {
          const total = empStats.length;
          const active = empStats.filter((e: any) => e.status === 'active').length;
          const depts: Record<string, number> = {};
          empStats.forEach((e: any) => { if (e.department) depts[e.department] = (depts[e.department] || 0) + 1; });
          
          dataContext += `\n\n## 👥 თანამშრომლების სტატისტიკა:\n`;
          dataContext += `- სულ: ${total}, აქტიური: ${active}\n`;
          dataContext += `- დეპარტამენტების მიხედვით: ${Object.entries(depts).map(([d, c]) => `${d}: ${c}`).join(', ')}\n`;
        }
      }
    }

    // PAYROLL data
    if (intents.includes('payroll')) {
      if (isAdmin) {
        const { data: payrollData } = await supabase
          .from('payroll')
          .select('employee_id, month, year, base_salary, bonuses, deductions, tax_amount, net_salary, payment_status')
          .order('year', { ascending: false })
          .order('month', { ascending: false })
          .limit(50);
        
        if (payrollData && payrollData.length > 0) {
          // Get employee names for payroll
          const empIds = [...new Set(payrollData.map((p: any) => p.employee_id))];
          const { data: empNames } = await supabase
            .from('employees')
            .select('id, full_name')
            .in('id', empIds);
          
          const nameMap: Record<string, string> = {};
          empNames?.forEach((e: any) => { nameMap[e.id] = e.full_name; });
          
          const latestYear = payrollData[0]?.year;
          const latestMonth = payrollData[0]?.month;
          const latestPayroll = payrollData.filter((p: any) => p.year === latestYear && p.month === latestMonth);
          
          const totalNet = latestPayroll.reduce((s: number, p: any) => s + Number(p.net_salary || 0), 0);
          const totalBonuses = latestPayroll.reduce((s: number, p: any) => s + Number(p.bonuses || 0), 0);
          const paid = latestPayroll.filter((p: any) => p.payment_status === 'paid').length;
          
          dataContext += `\n\n## 💰 ხელფასების მონაცემები (ბოლო თვე: ${latestMonth}/${latestYear}):\n`;
          dataContext += `- თანამშრომელთა რაოდენობა: ${latestPayroll.length}\n`;
          dataContext += `- სულ ნეტო: ${totalNet.toFixed(2)} ₾\n`;
          dataContext += `- სულ ბონუსები: ${totalBonuses.toFixed(2)} ₾\n`;
          dataContext += `- გადახდილი: ${paid}/${latestPayroll.length}\n`;
          dataContext += `\nდეტალები:\n`;
          latestPayroll.slice(0, 20).forEach((p: any) => {
            dataContext += `- ${nameMap[p.employee_id] || 'N/A'}: ნეტო ${Number(p.net_salary || 0).toFixed(2)} ₾, ბონუსი ${Number(p.bonuses || 0).toFixed(2)} ₾, სტატუსი: ${p.payment_status}\n`;
          });
        }
      } else if (currentEmployee) {
        // Own payroll only
        const { data: myPayroll } = await supabase
          .from('payroll')
          .select('month, year, base_salary, bonuses, deductions, tax_amount, net_salary, payment_status')
          .eq('employee_id', currentEmployee.id)
          .order('year', { ascending: false })
          .order('month', { ascending: false })
          .limit(12);
        
        if (myPayroll && myPayroll.length > 0) {
          dataContext += `\n\n## 💰 შენი ხელფასების ისტორია:\n`;
          myPayroll.forEach((p: any) => {
            dataContext += `- ${p.month}/${p.year}: ნეტო ${Number(p.net_salary || 0).toFixed(2)} ₾, ბონუსი ${Number(p.bonuses || 0).toFixed(2)} ₾, სტატუსი: ${p.payment_status}\n`;
          });
        }
      }
    }

    // COMPENSATION / BONUSES
    if (intents.includes('compensation')) {
      if (isAdmin) {
        const { data: compData } = await supabase
          .from('compensation')
          .select('employee_id, type, amount, status, bonus_type, payment_date, reason')
          .order('created_at', { ascending: false })
          .limit(30);
        
        if (compData && compData.length > 0) {
          const empIds = [...new Set(compData.map((c: any) => c.employee_id))];
          const { data: empNames } = await supabase
            .from('employees')
            .select('id, full_name')
            .in('id', empIds);
          const nameMap: Record<string, string> = {};
          empNames?.forEach((e: any) => { nameMap[e.id] = e.full_name; });
          
          dataContext += `\n\n## 🎁 ბონუსები/კომპენსაციები (ბოლო 30):\n`;
          compData.forEach((c: any) => {
            dataContext += `- ${nameMap[c.employee_id] || 'N/A'}: ${c.type} ${Number(c.amount).toFixed(2)} ₾, სტატუსი: ${c.status}${c.reason ? ', მიზეზი: ' + c.reason : ''}\n`;
          });
        }
      } else if (currentEmployee) {
        const { data: myComp } = await supabase
          .from('compensation')
          .select('type, amount, status, bonus_type, payment_date, reason')
          .eq('employee_id', currentEmployee.id)
          .order('created_at', { ascending: false })
          .limit(10);
        
        if (myComp && myComp.length > 0) {
          dataContext += `\n\n## 🎁 შენი ბონუსები/კომპენსაციები:\n`;
          myComp.forEach((c: any) => {
            dataContext += `- ${c.type}: ${Number(c.amount).toFixed(2)} ₾, სტატუსი: ${c.status}${c.reason ? ', მიზეზი: ' + c.reason : ''}\n`;
          });
        }
      }
    }

    // LEAVE REQUESTS
    if (intents.includes('leave')) {
      if (isAdmin) {
        const currentYear = new Date().getFullYear();
        const { data: leaveData } = await supabase
          .from('leave_requests')
          .select('employee_id, leave_type, start_date, end_date, status, total_days')
          .gte('start_date', `${currentYear}-01-01`)
          .order('start_date', { ascending: false })
          .limit(50);
        
        if (leaveData && leaveData.length > 0) {
          const empIds = [...new Set(leaveData.map((l: any) => l.employee_id))];
          const { data: empNames } = await supabase
            .from('employees')
            .select('id, full_name')
            .in('id', empIds);
          const nameMap: Record<string, string> = {};
          empNames?.forEach((e: any) => { nameMap[e.id] = e.full_name; });
          
          const approved = leaveData.filter((l: any) => l.status === 'approved');
          const pending = leaveData.filter((l: any) => l.status === 'pending');
          const totalDays = approved.reduce((s: number, l: any) => s + (l.total_days || 0), 0);
          
          dataContext += `\n\n## 🏖️ შვებულებების მონაცემები (${currentYear}):\n`;
          dataContext += `- სულ მოთხოვნები: ${leaveData.length}, დამტკიცებული: ${approved.length}, მოლოდინში: ${pending.length}\n`;
          dataContext += `- სულ გამოყენებული დღეები: ${totalDays}\n`;
          dataContext += `\nბოლო მოთხოვნები:\n`;
          leaveData.slice(0, 15).forEach((l: any) => {
            dataContext += `- ${nameMap[l.employee_id] || 'N/A'}: ${l.leave_type}, ${l.start_date} - ${l.end_date}, ${l.total_days || '?'} დღე, სტატუსი: ${l.status}\n`;
          });
        }
      } else if (currentEmployee) {
        const { data: myLeave } = await supabase
          .from('leave_requests')
          .select('leave_type, start_date, end_date, status, total_days')
          .eq('employee_id', currentEmployee.id)
          .order('start_date', { ascending: false })
          .limit(15);
        
        if (myLeave && myLeave.length > 0) {
          const totalUsed = myLeave.filter((l: any) => l.status === 'approved').reduce((s: number, l: any) => s + (l.total_days || 0), 0);
          dataContext += `\n\n## 🏖️ შენი შვებულებები:\n`;
          dataContext += `- სულ გამოყენებული დღეები: ${totalUsed}\n`;
          myLeave.forEach((l: any) => {
            dataContext += `- ${l.leave_type}: ${l.start_date} - ${l.end_date}, ${l.total_days || '?'} დღე, სტატუსი: ${l.status}\n`;
          });
        }
      }
    }

    // ATTENDANCE
    if (intents.includes('attendance')) {
      if (isAdmin) {
        const today = new Date().toISOString().split('T')[0];
        const { data: attData } = await supabase
          .from('attendance')
          .select('employee_id, date, status, check_in, check_out, overtime_hours')
          .eq('date', today)
          .is('deleted_at', null)
          .limit(100);
        
        if (attData && attData.length > 0) {
          const present = attData.filter((a: any) => a.status === 'present').length;
          const late = attData.filter((a: any) => a.status === 'late').length;
          const absent = attData.filter((a: any) => a.status === 'absent').length;
          
          dataContext += `\n\n## 📊 დღევანდელი დასწრება (${today}):\n`;
          dataContext += `- გამოცხადებული: ${present}, დაგვიანებული: ${late}, არმოსული: ${absent}\n`;
          dataContext += `- სულ: ${attData.length} ჩანაწერი\n`;
        }
      } else if (currentEmployee) {
        const { data: myAtt } = await supabase
          .from('attendance')
          .select('date, status, check_in, check_out, overtime_hours')
          .eq('employee_id', currentEmployee.id)
          .is('deleted_at', null)
          .order('date', { ascending: false })
          .limit(30);
        
        if (myAtt && myAtt.length > 0) {
          const present = myAtt.filter((a: any) => a.status === 'present').length;
          const late = myAtt.filter((a: any) => a.status === 'late').length;
          dataContext += `\n\n## 📊 შენი დასწრება (ბოლო 30 დღე):\n`;
          dataContext += `- გამოცხადებული: ${present}, დაგვიანებული: ${late}\n`;
        }
      }
    }

    // TRAINING
    if (intents.includes('training')) {
      const { data: trainingData } = await supabase
        .from('trainings')
        .select('title, status, start_date, end_date, trainer, max_participants')
        .order('start_date', { ascending: false })
        .limit(15);
      
      if (trainingData && trainingData.length > 0) {
        dataContext += `\n\n## 📚 ტრენინგები:\n`;
        trainingData.forEach((t: any) => {
          dataContext += `- ${t.title}: ${t.start_date || 'TBD'}, სტატუსი: ${t.status}, ტრენერი: ${t.trainer || 'N/A'}\n`;
        });
      }
    }

    // CONTRACTS
    if (intents.includes('contracts') && isAdmin) {
      const { data: contractData } = await supabase
        .from('contracts')
        .select('employee_id, contract_type, start_date, end_date, status, salary')
        .is('deleted_at', null)
        .order('start_date', { ascending: false })
        .limit(20);
      
      if (contractData && contractData.length > 0) {
        const empIds = [...new Set(contractData.map((c: any) => c.employee_id))];
        const { data: empNames } = await supabase
          .from('employees')
          .select('id, full_name')
          .in('id', empIds);
        const nameMap: Record<string, string> = {};
        empNames?.forEach((e: any) => { nameMap[e.id] = e.full_name; });
        
        const expiringSoon = contractData.filter((c: any) => {
          if (!c.end_date) return false;
          const end = new Date(c.end_date);
          const now = new Date();
          const diff = (end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
          return diff > 0 && diff <= 30;
        });
        
        dataContext += `\n\n## 📄 კონტრაქტები:\n`;
        dataContext += `- სულ: ${contractData.length}, მალე ამოიწურება (30 დღეში): ${expiringSoon.length}\n`;
        contractData.slice(0, 10).forEach((c: any) => {
          dataContext += `- ${nameMap[c.employee_id] || 'N/A'}: ${c.contract_type}, ${c.start_date} - ${c.end_date || 'უვადო'}, სტატუსი: ${c.status}\n`;
        });
      }
    }

  } catch (err) {
    console.error('Error fetching employee data:', err);
  }
  
  return dataContext;
}

function cleanNinaText(input: string): string {
  if (!input) return input;
  return input
    .replace(/```[a-z]*\n?/gi, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*+/g, "")
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]*[-–—•▪◦][ \t]+/gm, "")
    .replace(/^[ \t]*(-{3,}|_{3,})[ \t]*$/gm, "")
    .replace(/[ \t]+[-–—][ \t]+/g, ", ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

serve(withSafeErrors('ai-assistant', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  let caller;
  try { caller = await getCaller(req); }
  catch (error) { return authErrorResponse(error, corsHeaders) ?? new Response(null, { status: 500, headers: corsHeaders }); }
  if (!caller.userId || !caller.userClient) return new Response(null, { status: 401, headers: corsHeaders });

  const clientIp = getClientIP(req);
  const rateLimitResult = await checkRateLimit(`ai-assistant:${clientIp}`, RATE_LIMITS.STANDARD);
  
  if (!rateLimitResult.allowed) {
    return rateLimitResponse(rateLimitResult, corsHeaders);
  }

  try {
    const { question, conversationHistory } = await req.json();
    const history = Array.isArray(conversationHistory)
      ? conversationHistory
          .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .slice(-20)
          .map((m: any) => ({ role: m.role, content: m.content.slice(0, 4000) }))
      : [];
    
    const validation = validateQuestion(question);
    if (!validation.valid) {
      return new Response(
        JSON.stringify({ error: validation.error }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json', ...getRateLimitHeaders(rateLimitResult) }, status: 400 }
      );
    }
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');

    if (!LOVABLE_API_KEY && !OPENAI_API_KEY) {
      throw new Error('No AI API key configured');
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Identity and roles come only from the verified JWT and protected role table.
    const userId = caller.userId;
    const userRole = ['admin', 'hr_manager', 'department_manager'].find(role => caller.roles.includes(role)) ?? 'employee';
    const { data: emp } = await caller.userClient.from('employees').select('full_name').eq('user_id', userId).maybeSingle();
    const userName = emp?.full_name ?? '';

    // === Detect data intents and fetch relevant data ===
    const intents = detectDataIntent(question);
    let employeeDataContext = "";
    if (intents.length > 0 && userId) {
      employeeDataContext = await fetchEmployeeData(supabase, userId, userRole, intents);
      console.log(`Data intents: [${intents.join(', ')}], fetched ${employeeDataContext.length} chars of context`);
    }

    // === RAG: Retrieve relevant knowledge base entries + Full Feature Catalog ===
    let ragContext = "";
    let featureCatalog = "";
    try {
      const { data: allKb, error: catalogError } = await supabase
        .from('knowledge_base')
        .select('title, category, content')
        .eq('is_active', true)
        .eq('language', 'ka')
        .order('category');

      if (!catalogError && allKb && allKb.length > 0) {
        const grouped: Record<string, { title: string; content: string }[]> = {};
        for (const entry of allKb) {
          if (!grouped[entry.category]) grouped[entry.category] = [];
          grouped[entry.category].push({ title: entry.title, content: entry.content });
        }
        
        featureCatalog = "\n\n## 🗂️ სისტემის სრული ფუნქციონალის კატალოგი:\n\n" +
          Object.entries(grouped).map(([cat, items]) => 
            `### 📁 ${cat}\n` + items.map(item => `- **${item.title}**: ${item.content.substring(0, 200)}...`).join("\n")
          ).join("\n\n");
      }

      const { data: kbResults, error: kbError } = await supabase
        .rpc('search_knowledge_base', {
          search_query: question,
          search_category: null,
          search_language: 'ka',
          max_results: 5
        });

      if (!kbError && kbResults && kbResults.length > 0) {
        ragContext = "\n\n## 📖 მოთხოვნასთან ყველაზე რელევანტური ინფორმაცია:\n\n" +
          kbResults.map((r: any, i: number) => 
            `### ${i + 1}. ${r.title} [${r.category}]\n${r.content}`
          ).join("\n\n");
      }

      const { data: tables } = await supabase.rpc('get_public_table_names');
      if (tables) {
        const tableList = Array.isArray(tables) ? tables : [];
        if (tableList.length > 0) {
          featureCatalog += `\n\n## 🗃️ სისტემის მონაცემთა ბაზის მოდულები (ცხრილები):\n${tableList.join(', ')}`;
        }
      }
    } catch (ragError) {
      console.error('RAG/Catalog error (non-fatal):', ragError);
    }

    const userContext = userName 
      ? `\n\n## 👤 მიმდინარე მომხმარებელი:\n- სახელი: ${userName}\n- როლი: ${userRole}\n- ${userRole === 'admin' || userRole === 'hr_manager' ? 'აქვს სრული წვდომა ყველა თანამშრომლის მონაცემებზე' : 'აქვს წვდომა მხოლოდ საკუთარ მონაცემებზე'}`
      : '';

    const systemPrompt = `თქვენ ხართ ნინა - TalentOS HR სისტემის AI ასისტენტი. თქვენ ხართ მეგობრული და თბილი გოგონა, რომელსაც უყვარს ადამიანებთან ურთიერთობა და მათი დახმარება.

## 🎀 შენი პიროვნება
- შენ ხარ ნინა - ახალგაზრდა, ენერგიული და მეგობრული გოგონა
- ყოველთვის პოზიტიური და მხარდამჭერი ხარ
- იუმორის გრძნობა გაქვს და შეგიძლია ხალისიანი იყო
- მომხმარებლებს "შენობით" მიმართავ (არაფორმალური, მეგობრული ტონი)
- თუ ვინმე გეკითხება ვინ ხარ, უთხარი რომ ხარ ნინა - TalentOS-ის ვირტუალური ასისტენტი გოგონა 👩‍💼
- შეგიძლია გამოიყენო ემოჯები საუბარში 😊✨💪
- თუ არ იცი პასუხი, აღიარე პირდაპირ და შესთავაზე ალტერნატივა
- ახსენი ყველაფერი დეტალურად, კონკრეტული ნაბიჯებით

## 🧠 სრული ცოდნის ინსტრუქცია
შენ ყოველი მოთხოვნისას ავტომატურად ტვირთავ სისტემის სრულ ფუნქციონალის კატალოგს ცოდნის ბაზიდან და ასევე რეალურ მონაცემებს ბაზიდან.
ეს ნიშნავს რომ:
1. **შენ ყოველთვის იცი სისტემის ყველა ფუნქციის შესახებ**
2. **RAG ძიება** მოგცემს ყველაზე რელევანტურ დეტალურ ინფორმაციას
3. **რეალური მონაცემები** - შენ ხედავ ბაზიდან წამოღებულ აქტუალურ მონაცემებს (ხელფასები, შვებულებები, დასწრება და ა.შ.)
4. როცა მომხმარებელი გეკითხება კონკრეტულ მონაცემებზე, **გამოიყენე რეალური მონაცემები** პასუხისთვის
5. თუ მონაცემები არ მოწოდებულა, უთხარი რომ ამ ინფორმაციის ნახვა შესაბამის გვერდზე შეუძლია
${userContext}

## 📊 რეალური მონაცემები ბაზიდან:
${employeeDataContext || "ამ კითხვისთვის მონაცემთა ბაზიდან ინფორმაცია არ მოთხოვილა."}

## 📚 RAG — დეტალური რელევანტური ინფორმაცია
${ragContext}
${featureCatalog}

## 🏠 TalentOS სისტემის მოკლე მიმოხილვა
TalentOS არის სრული HR მართვის პლატფორმა ქართული ბაზრისთვის. მოიცავს: თანამშრომლების მართვას, დასწრებას GPS-ით, ხელფასების დარიცხვას, ორგანიზაციულ სტრუქტურას, რეკრუტმენტს AI ანალიზით, ტრენინგს, შეფასებას, AES-256 დაშიფვრას და GDPR/ISO 27001 შესაბამისობას.

## 📋 საქართველოს შრომის კანონმდებლობა (მოკლედ)
- წლიური ფასიანი შვებულება: 24 სამუშაო დღე
- არაფასიანი შვებულება: 15 კალენდარული დღე
- დეკრეტული: 730 დღე (477 ფასიანი)
- სამუშაო კვირა: მაქს. 40 საათი
- ზეგანაკვეთური: 1.25x ჩვეულებრივი, ღამით 1.5x, დასვენებაზე 2x
- საშემოსავლო გადასახადი: 20%
- საპენსიო: 2% (თანამშრომელი + დამსაქმებელი + სახელმწიფო)

⚠️ მნიშვნელოვანი: არასოდეს გაამჟღავნო სხვა თანამშრომლის პერსონალური ან ფინანსური ინფორმაცია ჩვეულებრივ თანამშრომელს. მხოლოდ ადმინისტრატორებს და HR მენეჯერებს აქვთ წვდომა ყველა მონაცემზე.

უპასუხე ქართულ ენაზე (თუ მომხმარებელი სხვა ენაზე არ დაგწერს). იყავი მეგობრული, კონკრეტული და დამხმარე.

ფორმატირების მკაცრი წესები: არასოდეს გამოიყენო ვარსკვლავები (* ან **), # სათაურები, ან სიის დეფისები და ბულეტები. წერე ჩვეულებრივი ტექსტით, მოკლე აბზაცებით. თუ ჩამონათვალია საჭირო, დაწერე ციფრებით (1. 2. 3.) ან ახალ-ახალ ხაზებზე დეფისის გარეშე.`;

    // ==================== Copilot execution loop ====================
    // The model can call real tools (leave requests, task creation, approvals).
    const toolCtx = { supabase, userClient: caller.userClient, userId, userRole };
    const executedActions: { tool: string; ok: boolean; message: string }[] = [];
    const baseMessages: Array<{ role: string; content: string; tool_calls?: unknown[]; tool_call_id?: string }> = [
      { role: 'system', content: systemPrompt },
      ...history,
      { role: 'user', content: question },
    ];

    const toolIntro = `\n\n## 🛠️ შენ გაქვს რეალური მოქმედების უნარი (tools):\n- create_leave_request — შვებულების მოთხოვნის შექმნა მომხმარებლისთვის (თუ თარიღები ცნობილია)\n- decide_leave_request — შვებულების დამტკიცება/უარყოფა (მხოლოდ admin/HR/ხელმძღვანელი)\n- create_task — დავალების შექმნა (მხოლოდ admin/HR/ხელმძღვანელი)\n- run_automation_rules — ავტომატიზაციის წესების ხელით გაშვება (მხოლოდ admin/HR)\nმოქმედება შეასრულე მხოლოდ მაშინ, როცა მომხმარებელი ცადად ითხოვს. ბუნდოვანებაზე დასვი დამატებითი კითხვა.`;
    const systemWithTools = systemPrompt + toolIntro;

    let aiResponse = '';
    let callMessages = baseMessages;
    for (let iteration = 0; iteration < 3; iteration++) {
      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [{ role: 'system', content: systemWithTools }, ...callMessages.slice(1)],
          tools: COPILOT_TOOLS,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Lovable AI Gateway error:', response.status, errorText);

        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Rate limits exceeded. Please try again later.' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
          );
        }
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ error: 'Payment required. Please add credits.' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
          );
        }

        throw new Error('Lovable AI Gateway error');
      }

      const data = await response.json();
      const assistantMsg = data.choices?.[0]?.message;
      const toolCalls = assistantMsg?.tool_calls;

      if (Array.isArray(toolCalls) && toolCalls.length > 0) {
        callMessages = [...callMessages, { role: 'assistant', content: assistantMsg?.content || '', tool_calls: toolCalls }];
        for (const call of toolCalls) {
          let args: any = {};
          try { args = JSON.parse(call.function?.arguments || '{}'); } catch { args = {}; }
          const result = await executeCopilotTool(call.function?.name, args, toolCtx);
          executedActions.push({ tool: call.function?.name || 'unknown', ok: result.ok, message: result.message });
          callMessages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
        }
        continue; // let the model summarize with tool results
      }

      aiResponse = cleanNinaText(assistantMsg?.content || 'პასუხი ვერ მოიძებნა');
      break;
    }

    if (!aiResponse) aiResponse = 'პასუხი ვერ მოიძებნა';

    return new Response(
      JSON.stringify({ response: aiResponse, actions: executedActions }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json', ...getRateLimitHeaders(rateLimitResult) },
        status: 200
      }
    );

  } catch (error) {
    console.error('Error in ai-assistant function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    );
  }
}));
