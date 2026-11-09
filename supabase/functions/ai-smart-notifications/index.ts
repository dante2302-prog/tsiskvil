import { withSafeErrors } from '../_shared/safeErrors.ts';
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface UpcomingEvent {
  type: 'contract_expiry' | 'birthday' | 'work_anniversary' | 'document_pending' | 'evaluation_due' | 'probation_end';
  employee_id: string;
  employee_name: string;
  employee_email: string;
  employee_phone?: string;
  days_until: number;
  details: string;
  priority: 'high' | 'medium' | 'low';
}

serve(withSafeErrors('ai-smart-notifications', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    const cronSecret = Deno.env.get('CRON_SECRET');

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // ===== AUTH CHECK: cron secret OR admin/HR JWT =====
    const authHeader = req.headers.get('Authorization') ?? '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    let authorized = false;
    if (cronSecret && bearer === cronSecret) {
      authorized = true;
    } else if (bearer) {
      const { data: userData } = await supabase.auth.getUser(bearer);
      if (userData?.user) {
        const { data: roles } = await supabase
          .from('user_roles').select('role').eq('user_id', userData.user.id);
        authorized = !!roles?.some((r: any) => r.role === 'admin' || r.role === 'hr_manager');
      }
    }
    if (!authorized) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const today = new Date();
    const upcomingEvents: UpcomingEvent[] = [];

    // 1. Contract Expiry - Get contracts expiring in next 30 days
    const { data: expiringContracts } = await supabase
      .from('contracts')
      .select(`
        *,
        employees!contracts_employee_id_fkey (id, full_name, email, phone, user_id)
      `)
      .not('end_date', 'is', null)
      .gte('end_date', today.toISOString().split('T')[0])
      .lte('end_date', new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
      .eq('status', 'active');

    if (expiringContracts) {
      for (const contract of expiringContracts) {
        const endDate = new Date(contract.end_date);
        const daysUntil = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        upcomingEvents.push({
          type: 'contract_expiry',
          employee_id: contract.employees.id,
          employee_name: contract.employees.full_name,
          employee_email: contract.employees.email,
          employee_phone: contract.employees.phone,
          days_until: daysUntil,
          details: `კონტრაქტი იწურება ${contract.end_date}`,
          priority: daysUntil <= 7 ? 'high' : daysUntil <= 14 ? 'medium' : 'low'
        });
      }
    }

    // 2. Birthdays - Get employees with birthdays in next 7 days
    const { data: employees } = await supabase
      .from('employees')
      .select('id, full_name, email, phone, user_id, date_of_birth, hire_date')
      .eq('status', 'active')
      .not('date_of_birth', 'is', null);

    if (employees) {
      for (const emp of employees) {
        // Birthday check
        if (emp.date_of_birth) {
          const birthDate = new Date(emp.date_of_birth);
          const thisYearBirthday = new Date(today.getFullYear(), birthDate.getMonth(), birthDate.getDate());
          
          if (thisYearBirthday < today) {
            thisYearBirthday.setFullYear(today.getFullYear() + 1);
          }
          
          const daysUntilBirthday = Math.ceil((thisYearBirthday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          
          if (daysUntilBirthday <= 7 && daysUntilBirthday >= 0) {
            upcomingEvents.push({
              type: 'birthday',
              employee_id: emp.id,
              employee_name: emp.full_name,
              employee_email: emp.email,
              employee_phone: emp.phone,
              days_until: daysUntilBirthday,
              details: `დაბადების დღე ${thisYearBirthday.toISOString().split('T')[0]}`,
              priority: daysUntilBirthday === 0 ? 'high' : 'low'
            });
          }
        }

        // Work Anniversary check
        if (emp.hire_date) {
          const hireDate = new Date(emp.hire_date);
          const thisYearAnniversary = new Date(today.getFullYear(), hireDate.getMonth(), hireDate.getDate());
          
          if (thisYearAnniversary < today) {
            thisYearAnniversary.setFullYear(today.getFullYear() + 1);
          }
          
          const daysUntilAnniversary = Math.ceil((thisYearAnniversary.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          const yearsWorked = thisYearAnniversary.getFullYear() - hireDate.getFullYear();
          
          // Only notify for significant anniversaries (1, 5, 10, 15, 20+ years)
          const isSignificant = yearsWorked === 1 || yearsWorked % 5 === 0;
          
          if (daysUntilAnniversary <= 7 && daysUntilAnniversary >= 0 && isSignificant) {
            upcomingEvents.push({
              type: 'work_anniversary',
              employee_id: emp.id,
              employee_name: emp.full_name,
              employee_email: emp.email,
              employee_phone: emp.phone,
              days_until: daysUntilAnniversary,
              details: `${yearsWorked} წლის იუბილე სამსახურში`,
              priority: daysUntilAnniversary === 0 ? 'high' : 'medium'
            });
          }
        }
      }
    }

    // 3. Pending Document Signatures - older than 3 days
    const { data: pendingSignatures } = await supabase
      .from('document_signatures')
      .select(`
        *,
        employees!document_signatures_employee_id_fkey (id, full_name, email, phone, user_id),
        documents!document_signatures_document_id_fkey (title)
      `)
      .eq('is_acknowledged', false)
      .is('signed_at', null);

    if (pendingSignatures) {
      for (const sig of pendingSignatures) {
        const createdAt = new Date(sig.created_at);
        const daysPending = Math.ceil((today.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysPending >= 3) {
          upcomingEvents.push({
            type: 'document_pending',
            employee_id: sig.employees.id,
            employee_name: sig.employees.full_name,
            employee_email: sig.employees.email,
            employee_phone: sig.employees.phone,
            days_until: -daysPending,
            details: `დოკუმენტი "${sig.documents?.title}" ელოდება ხელმოწერას ${daysPending} დღეა`,
            priority: daysPending >= 7 ? 'high' : 'medium'
          });
        }
      }
    }

    // 4. Probation Period Ending - check employees on probation
    const { data: probationEmployees } = await supabase
      .from('employees')
      .select('id, full_name, email, phone, user_id, hire_date, probation_months')
      .eq('status', 'active')
      .eq('on_probation', true)
      .not('probation_months', 'is', null);

    if (probationEmployees) {
      for (const emp of probationEmployees) {
        if (emp.hire_date && emp.probation_months) {
          const hireDate = new Date(emp.hire_date);
          const probationEndDate = new Date(hireDate);
          probationEndDate.setMonth(probationEndDate.getMonth() + emp.probation_months);
          
          const daysUntilEnd = Math.ceil((probationEndDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          
          if (daysUntilEnd <= 14 && daysUntilEnd >= 0) {
            upcomingEvents.push({
              type: 'probation_end',
              employee_id: emp.id,
              employee_name: emp.full_name,
              employee_email: emp.email,
              employee_phone: emp.phone,
              days_until: daysUntilEnd,
              details: `გამოსაცდელი ვადა მთავრდება ${probationEndDate.toISOString().split('T')[0]}`,
              priority: daysUntilEnd <= 7 ? 'high' : 'medium'
            });
          }
        }
      }
    }

    // Generate AI-powered notification messages
    let aiGeneratedMessages: any[] = [];
    
    if ((lovableApiKey || openaiApiKey) && upcomingEvents.length > 0) {
      try {
        const systemPrompt = `შენ ხარ HR ასისტენტი. შექმენი მოკლე, პროფესიონალური შეტყობინებები ქართულ ენაზე თითოეული მოვლენისთვის.
        შეტყობინებები უნდა იყოს:
        - მოკლე (50-100 სიტყვა)
        - პროფესიონალური
        - მოტივაციური (დაბადების დღე, იუბილე)
        - ინფორმატიული (კონტრაქტი, დოკუმენტი)
        
        დააბრუნე JSON მასივი შემდეგი ფორმატით:
        [{"employee_id": "id", "title": "სათაური", "message": "შეტყობინება", "type": "ტიპი"}]`;

        const userPrompt = `შექმენი შეტყობინებები ამ მოვლენებისთვის: ${JSON.stringify(upcomingEvents)}`;

        let aiResponse;

        if (lovableApiKey) {
          aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${lovableApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.5-flash',
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
              ],
            }),
          });
        } else {
          aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${openaiApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'gpt-4o-mini',
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
              ],
            }),
          });
        }

        if (aiResponse.ok) {
          const aiData = await aiResponse.json();
          const content = aiData.choices?.[0]?.message?.content;
          
          if (content) {
            try {
              // Extract JSON from the response
              const jsonMatch = content.match(/\[[\s\S]*\]/);
              if (jsonMatch) {
                aiGeneratedMessages = JSON.parse(jsonMatch[0]);
              }
            } catch (parseError) {
              console.error('Error parsing AI response:', parseError);
            }
          }
        }
      } catch (aiError) {
        console.error('AI generation error:', aiError);
      }
    }

    // Create notifications
    const notifications: any[] = [];
    
    for (const event of upcomingEvents) {
      const aiMessage = aiGeneratedMessages.find(m => m.employee_id === event.employee_id);
      
      // Get user_id for the employee
      const { data: empData } = await supabase
        .from('employees')
        .select('user_id')
        .eq('id', event.employee_id)
        .single();

      // Notification for HR/Admin
      const { data: hrUsers } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['admin', 'hr_manager']);

      if (hrUsers) {
        for (const hr of hrUsers) {
          notifications.push({
            title: aiMessage?.title || getDefaultTitle(event.type),
            message: aiMessage?.message || event.details,
            type: 'general',
            target_audience: 'specific',
            user_id: hr.user_id,
          });
        }
      }

      // Personal notification for the employee (birthdays, anniversaries)
      if (['birthday', 'work_anniversary'].includes(event.type) && empData?.user_id) {
        notifications.push({
          title: aiMessage?.title || getDefaultTitle(event.type),
          message: aiMessage?.message || event.details,
          type: 'general',
          target_audience: 'specific',
          user_id: empData.user_id,
        });
      }
    }

    // Insert notifications (avoid duplicates by checking recent notifications)
    let insertedCount = 0;
    for (const notif of notifications) {
      const { data: existing } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', notif.user_id)
        .eq('title', notif.title)
        .gte('created_at', new Date(today.getTime() - 24 * 60 * 60 * 1000).toISOString())
        .limit(1);

      if (!existing || existing.length === 0) {
        await supabase.from('notifications').insert(notif);
        insertedCount++;
      }
    }

    console.log(`AI Smart Notifications: Found ${upcomingEvents.length} events, created ${insertedCount} notifications`);

    return new Response(JSON.stringify({
      success: true,
      events_found: upcomingEvents.length,
      notifications_created: insertedCount,
      events: upcomingEvents,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    console.error('Error in ai-smart-notifications:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}));

function getDefaultTitle(type: string): string {
  switch (type) {
    case 'contract_expiry': return 'კონტრაქტის ვადის გაფრთხილება';
    case 'birthday': return 'დაბადების დღის შეხსენება';
    case 'work_anniversary': return 'სამსახურის იუბილე';
    case 'document_pending': return 'დაუდასტურებელი დოკუმენტი';
    case 'evaluation_due': return 'ატესტაციის შეხსენება';
    case 'probation_end': return 'გამოსაცდელი ვადის დასრულება';
    default: return 'შეტყობინება';
  }
}
