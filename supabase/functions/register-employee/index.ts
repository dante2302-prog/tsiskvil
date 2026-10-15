import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";
import { sendAndLogEmail } from "../_shared/send-and-log-email.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface RegisterEmployeeRequest {
  email: string;
  password: string;
  fullName: string;
  role: 'admin' | 'hr_manager' | 'department_manager' | 'employee';
  department?: string;
  position?: string;
  phone?: string;
  gender?: string;
  workScheduleId?: string;
  educationLevel?: string;
  personalId?: string;
  createdBy: string;
}

export function isStrongPassword(pw?: string): pw is string {
  return !!pw && pw.length >= 8 && /[a-zA-Z]/.test(pw) && /\d/.test(pw) && !/^(.)\1+$/.test(pw);
}

export function generateTempPassword(length = 12): string {
  const sets = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%*'];
  const all = sets.join('');
  const rnd = (n: number) => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] % n; };
  const chars = sets.map((s) => s[rnd(s.length)]);
  while (chars.length < length) chars.push(all[rnd(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}

if (import.meta.main) serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Rate limiting - strict for registration (5 requests per minute)
  const clientIP = getClientIP(req);
  const rateLimitResult = checkRateLimit(`register-employee:${clientIP}`, RATE_LIMITS.STRICT);
  
  if (!rateLimitResult.allowed) {
    console.log(`Rate limit exceeded for IP: ${clientIP}`);
    return rateLimitResponse(rateLimitResult, corsHeaders);
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );

    // ===== AUTH CHECK: only admin/hr_manager may register employees =====
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      // Allow first-ever admin bootstrap (no admins exist yet)
      const { data: anyAdmin } = await supabaseAdmin.rpc('has_any_admin');
      if (anyAdmin) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    } else {
      const token = authHeader.replace('Bearer ', '');
      const { data: userData, error: authErr } = await supabaseAdmin.auth.getUser(token);
      if (authErr || !userData?.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: roles } = await supabaseAdmin
        .from('user_roles').select('role').eq('user_id', userData.user.id);
      const allowed = roles?.some((r: any) => r.role === 'admin' || r.role === 'hr_manager');
      if (!allowed) {
        return new Response(JSON.stringify({ error: 'Forbidden: admin/HR role required' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const requestData: RegisterEmployeeRequest = await req.json();
    const {
      email,
      password: requestedPassword,
      fullName,
      department,
      position,
      phone,
      gender,
      workScheduleId,
      educationLevel,
      personalId,
      createdBy,
    } = requestData;

    const password = isStrongPassword(requestedPassword) ? requestedPassword : generateTempPassword();

    // --- 1) Check if this is the first user (no admins exist) ---
    let effectiveRole = requestData.role;
    
    const { data: existingAdmins, error: adminCheckError } = await supabaseAdmin
      .from('user_roles')
      .select('id')
      .eq('role', 'admin')
      .limit(1);
    
    if (!adminCheckError && (!existingAdmins || existingAdmins.length === 0)) {
      // No admins exist - this is the first user, make them admin
      console.log('No admins exist - assigning admin role to first registered user');
      effectiveRole = 'admin';
    }

    // --- 2) Always clean up existing auth user with this email (to allow reuse) ---
    try {
      const { data: userList, error: listError } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

      if (listError) {
        console.error('Error listing auth users:', listError);
      } else if (userList?.users) {
        const authUserWithEmail = userList.users.find((u) => u.email === email);

        if (authUserWithEmail) {
          console.log(`Deleting existing auth user ${authUserWithEmail.id} for ${email} before re-registration`);
          const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(
            authUserWithEmail.id,
          );

          if (deleteError) {
            console.error('Error deleting existing auth user:', deleteError);
          } else {
            console.log(`Successfully deleted existing auth user for ${email}`);
          }
        }
      }
    } catch (authCheckError: any) {
      console.error('Error in auth cleanup:', authCheckError);
      console.error('Error details:', JSON.stringify(authCheckError));
      // Continue anyway - let createUser call handle it
    }

    // --- 3) Create auth user ---
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role: effectiveRole,
      },
    });

    if (authError) {
      console.error('Auth user creation error:', authError);
      if ((authError as any)?.code === 'weak_password' || (authError as any)?.name === 'AuthWeakPasswordError') {
        return new Response(
          JSON.stringify({ error: 'პაროლი ძალიან მარტივია. გამოიყენეთ მინიმუმ 8 სიმბოლო ასოებით და ციფრებით, ან დატოვეთ ველი ცარიელი.', code: 'weak_password' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      const code = (authError as any).code;
      const message = (authError as any).message || '';

      // If email already exists in auth, return friendly 400 instead of 500
      if (code === 'email_exists' || message.includes('already been registered')) {
        return new Response(
          JSON.stringify({ error: 'მომხმარებელი ამ ელ-ფოსტით უკვე არსებობს სისტემაში' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          },
        );
      }

      throw authError;
    }

    if (!authData?.user) {
      throw new Error('User creation failed');
    }

    // --- 4) Create user role in user_roles table ---
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        role: effectiveRole,
      });

    if (roleError) {
      console.error('Error inserting user role:', roleError);
      // Continue anyway - role can be assigned manually
    } else {
      console.log(`User role '${effectiveRole}' assigned to user ${authData.user.id}`);
    }

    // --- 5) Create employee record ---
    let newEmployee: any = null;

    if (department && position) {
      // Before inserting, delete any existing employee rows with this email, personal_id, or phone
      const deleteConditions = supabaseAdmin
        .from('employees')
        .delete();
      
      // Build OR condition for duplicate fields
      if (email) {
        await deleteConditions.eq('email', email);
      }
      if (personalId) {
        await supabaseAdmin
          .from('employees')
          .delete()
          .eq('personal_id', personalId);
      }
      if (phone) {
        await supabaseAdmin
          .from('employees')
          .delete()
          .eq('phone', phone);
      }

      const { data: employeeRow, error: employeeError } = await supabaseAdmin
        .from('employees')
        .insert([
          {
            email,
            full_name: fullName,
            department,
            position,
            phone: phone || null,
            gender: gender || null,
            education_level: educationLevel || null,
            personal_id: personalId || null,
            hire_date: new Date().toISOString().split('T')[0],
            created_by: createdBy,
            work_schedule_id: workScheduleId || null,
            user_id: authData.user.id,
            has_changed_password: false,
          },
        ])
        .select()
        .single();

      if (employeeError) {
        console.error('Employee insert error:', employeeError);
        const code = (employeeError as any).code;
        const message = (employeeError as any).message || '';

        if (code === '23505' && message.includes('employees_email_key')) {
          return new Response(
            JSON.stringify({ error: 'თანამშრომელი ამ ელ-ფოსტით უკვე არსებობს სისტემაში' }),
            {
              status: 400,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            },
          );
        }

        throw employeeError;
      }

      newEmployee = employeeRow;

      // --- 6) If schedule template is selected, create work schedule ---
      if (newEmployee && workScheduleId) {
        const { data: scheduleTemplate } = await supabaseAdmin
          .from('schedule_templates')
          .select('schedule_type, name, start_time, end_time, weekly_hours, break_duration, no_break, work_days')
          .eq('id', workScheduleId)
          .single();

        if (scheduleTemplate) {
          await supabaseAdmin
            .from('work_schedules')
            .insert({
              employee_id: newEmployee.id,
              template_id: workScheduleId,
              schedule_type: scheduleTemplate.schedule_type || scheduleTemplate.name,
              start_time: scheduleTemplate.start_time,
              end_time: scheduleTemplate.end_time,
              break_duration: scheduleTemplate.break_duration || 0,
              effective_from: new Date().toISOString().split('T')[0],
              effective_to: null,
              created_by: createdBy,
            });
        }
      }

      // --- 7) Send welcome email (password is sent via SMS only — never via email) ---
      try {
        await sendAndLogEmail("employee-welcome", email, {
          templateData: {
            fullName,
            email,
            loginUrl: Deno.env.get("SUPABASE_URL"),
          },
          idempotencyKey: `welcome-${newEmployee.id}`,
        });
      } catch (emailError) {
        console.error("Error sending welcome email:", emailError);
      }

      // --- 8) Send SMS with temporary password (if phone exists) ---
      if (phone) {
        const loginLink = `${Deno.env.get('SUPABASE_URL')}`;
        const message = `გამარჯობა ${fullName}! თქვენ წარმატებით დარეგისტრირდით HR & CRM Pro სისტემაში.\n\nმომხმარებელი: ${email}\nდროებითი პაროლი: ${password}\n\n⚠️ ეს არის ერთჯერადი პაროლი. უსაფრთხოების მიზნით, გთხოვთ პირველივე შესვლისას შეცვალოთ იგი.\n\nშესვლის ბმული: ${loginLink}`;

        try {
          await supabaseAdmin.functions.invoke('send-sms', {
            body: { to: phone, message },
          });
        } catch (smsError) {
          console.error('Error sending SMS:', smsError);
        }
      }

      // --- 9) Create notifications for manager + HR/admin ---
      const { data: deptData } = await supabaseAdmin
        .from('departments')
        .select('manager_id')
        .eq('name', department)
        .maybeSingle();

      const { data: adminHrUsers } = await supabaseAdmin
        .from('user_roles')
        .select('user_id')
        .in('role', ['admin', 'hr_manager']);

      const notificationRecipients: string[] = [];

      if (deptData?.manager_id) {
        const { data: managerEmployee } = await supabaseAdmin
          .from('employees')
          .select('user_id')
          .eq('id', deptData.manager_id)
          .maybeSingle();

        if (managerEmployee?.user_id) {
          notificationRecipients.push(managerEmployee.user_id);
        }
      }

      if (adminHrUsers) {
        notificationRecipients.push(...adminHrUsers.map((u) => u.user_id));
      }

      if (notificationRecipients.length > 0) {
        await supabaseAdmin
          .from('notifications')
          .insert(
            notificationRecipients.map((userId) => ({
              title: 'ახალი თანამშრომელი დარეგისტრირდა',
              message: `${fullName} დარეგისტრირდა დეპარტამენტში: ${department}, პოზიცია: ${position}`,
              type: 'new_employee',
              target_audience: 'specific',
              user_id: userId,
              created_by: createdBy,
            })),
          );
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        password,
        userId: authData.user.id,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch (error: any) {
    console.error('Employee registration error:', error);
    return new Response(
      JSON.stringify({ error: error?.message ?? 'Unexpected error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});
