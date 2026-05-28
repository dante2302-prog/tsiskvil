import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

const ALL_TABLES = [
  'employees', 'departments', 'positions', 'attendance', 'leave_requests',
  'leave_types', 'contracts', 'contract_templates', 'documents', 'payroll',
  'payroll_details', 'payroll_components', 'salary_history', 'employee_benefits',
  'benefit_types', 'benefit_plans', 'employee_benefit_enrollments',
  'compensation', 'budget_plans', 'budget_expenses', 'announcements',
  'assets', 'candidates', 'job_vacancies', 'job_descriptions',
  'training_courses', 'training_sessions', 'training_enrollments',
  'disciplinary_actions', 'employee_evaluations', 'performance_reviews',
  'objectives', 'key_results', 'tasks', 'employee_schedules',
  'work_schedules', 'shift_schedules', 'shift_templates', 'schedule_templates',
  'public_holidays', 'office_locations', 'companies', 'organization_info',
  'notifications', 'badges', 'employee_badges', 'recognitions',
  'overtime_requests', 'vehicle_requests', 'business_trip_requests',
  'service_trips', 'contacts', 'deals', 'support_tickets',
  'onboarding_templates', 'onboarding_tasks', 'video_tutorials',
  'custom_roles', 'role_permissions', 'user_roles', 'profiles',
  'pension_payments', 'deduction_types', 'employee_deductions',
  'expense_categories', 'expense_requests'
]

async function exportTables(adminClient: any, tables: string[], createdBy?: string) {
  const backup: Record<string, any> = {
    metadata: {
      version: '1.0',
      created_at: new Date().toISOString(),
      created_by: createdBy || 'system',
      tables_included: tables,
    },
    data: {},
  }

  let totalRows = 0
  for (const table of tables) {
    if (!/^[a-z_][a-z0-9_]*$/.test(table)) continue
    const { data, error } = await adminClient.from(table).select('*')
    if (error) {
      console.error(`Error exporting table ${table}:`, error.message)
      backup.data[table] = { error: error.message, rows: [] }
    } else {
      const count = (data || []).length
      totalRows += count
      backup.data[table] = { rows: data || [], count }
    }
  }

  return { backup, totalRows }
}

async function saveToStorage(adminClient: any, backup: any) {
  const date = new Date().toISOString().replace(/[:.]/g, '-')
  const fileName = `backup-${date}.json`
  const filePath = `backups/${fileName}`
  const content = JSON.stringify(backup, null, 2)
  const blob = new Blob([content], { type: 'application/json' })

  const { error } = await adminClient.storage
    .from('database-backups')
    .upload(filePath, blob, { contentType: 'application/json', upsert: false })

  if (error) {
    console.error('Storage upload error:', error.message)
    return { filePath: null, fileSize: 0, error: error.message }
  }

  return { filePath, fileSize: content.length, error: null }
}

function calculateNextBackup(frequency: string): string {
  const now = new Date()
  switch (frequency) {
    case 'daily':
      now.setDate(now.getDate() + 1)
      now.setHours(3, 0, 0, 0) // 3 AM
      break
    case 'weekly':
      now.setDate(now.getDate() + 7)
      now.setHours(3, 0, 0, 0)
      break
    case 'monthly':
      now.setMonth(now.getMonth() + 1)
      now.setDate(1)
      now.setHours(3, 0, 0, 0)
      break
  }
  return now.toISOString()
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const adminClient = createClient(supabaseUrl, supabaseServiceKey)

    const body = await req.json()
    const { action } = body

    // Scheduled backup - cron only, requires CRON_SECRET
    if (action === 'scheduled') {
      const cronSecret = Deno.env.get('CRON_SECRET');
      const authHeader = req.headers.get('Authorization') ?? '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      if (!cronSecret || bearer !== cronSecret) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      console.log('Running scheduled backup check...')
      
      const { data: schedules } = await adminClient
        .from('backup_schedules')
        .select('*')
        .eq('is_enabled', true)
        .lte('next_backup_at', new Date().toISOString())

      if (!schedules || schedules.length === 0) {
        return new Response(JSON.stringify({ message: 'No scheduled backups due' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const results = []
      for (const schedule of schedules) {
        const tables = schedule.selected_tables.length > 0 ? schedule.selected_tables : ALL_TABLES
        const { backup, totalRows } = await exportTables(adminClient, tables, 'scheduled')
        const storage = await saveToStorage(adminClient, backup)

        // Record in history
        await adminClient.from('backup_history').insert({
          schedule_id: schedule.id,
          backup_type: 'scheduled',
          status: storage.error ? 'failed' : 'completed',
          file_path: storage.filePath,
          file_size_bytes: storage.fileSize,
          tables_included: tables,
          total_rows: totalRows,
          error_message: storage.error,
        })

        // Update schedule
        await adminClient
          .from('backup_schedules')
          .update({
            last_backup_at: new Date().toISOString(),
            next_backup_at: calculateNextBackup(schedule.frequency),
            updated_at: new Date().toISOString(),
          })
          .eq('id', schedule.id)

        // Send email notification to admins
        if (schedule.send_email) {
          const recipients = schedule.email_recipients?.length > 0 
            ? schedule.email_recipients 
            : []
          
          // Notify via in-app notifications
          const { data: adminRoles } = await adminClient
            .from('user_roles')
            .select('user_id')
            .eq('role', 'admin')

          if (adminRoles) {
            for (const admin of adminRoles) {
              await adminClient.from('notifications').insert({
                title: storage.error 
                  ? '❌ ავტომატური ბექაფი ვერ შეიქმნა' 
                  : '✅ ავტომატური ბექაფი წარმატებით შეიქმნა',
                message: storage.error
                  ? `ბექაფის შექმნა ვერ მოხერხდა: ${storage.error}`
                  : `ბექაფი შეინახა (${totalRows} ჩანაწერი, ${tables.length} ცხრილი)`,
                type: 'general',
                target_audience: 'specific',
                user_id: admin.user_id,
              })
            }
          }

          results.push({ schedule_id: schedule.id, success: !storage.error, totalRows })
        }
      }

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Manual actions require auth
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const { data: roleData } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)

    const isAdmin = roleData?.some((r: any) => r.role === 'admin')
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (action === 'export') {
      const { tables, saveToCloud } = body
      if (!tables || !Array.isArray(tables) || tables.length === 0) {
        return new Response(JSON.stringify({ error: 'No tables selected' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const { backup, totalRows } = await exportTables(adminClient, tables, user.email)

      // Save to storage if requested
      if (saveToCloud) {
        const storage = await saveToStorage(adminClient, backup)
        await adminClient.from('backup_history').insert({
          backup_type: 'manual',
          status: storage.error ? 'failed' : 'completed',
          file_path: storage.filePath,
          file_size_bytes: storage.fileSize,
          tables_included: tables,
          total_rows: totalRows,
          error_message: storage.error,
          created_by: user.id,
        })
      }

      return new Response(JSON.stringify(backup), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (action === 'restore') {
      const { backupData } = body
      if (!backupData || !backupData.data) {
        return new Response(JSON.stringify({ error: 'Invalid backup data' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const results: Record<string, { success: boolean; inserted: number; error?: string }> = {}

      for (const [table, tableData] of Object.entries(backupData.data as Record<string, any>)) {
        if (!/^[a-z_][a-z0-9_]*$/.test(table)) {
          results[table] = { success: false, inserted: 0, error: 'Invalid table name' }
          continue
        }
        const rows = tableData.rows
        if (!rows || !Array.isArray(rows) || rows.length === 0) {
          results[table] = { success: true, inserted: 0 }
          continue
        }
        let inserted = 0
        const batchSize = 100
        for (let i = 0; i < rows.length; i += batchSize) {
          const batch = rows.slice(i, i + batchSize)
          const { error } = await adminClient
            .from(table)
            .upsert(batch, { onConflict: 'id', ignoreDuplicates: false })
          if (error) {
            results[table] = { success: false, inserted, error: error.message }
            break
          }
          inserted += batch.length
        }
        if (!results[table]) {
          results[table] = { success: true, inserted }
        }
      }

      return new Response(JSON.stringify({ success: true, results }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (action === 'list-tables') {
      return new Response(JSON.stringify({ tables: ALL_TABLES }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Backup function error:', error)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
