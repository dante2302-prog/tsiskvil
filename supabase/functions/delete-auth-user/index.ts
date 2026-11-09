import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { getCaller, requireRole } from '../_shared/authz.ts'
import { deletionBlock } from './security.ts'
import { assertTargetAllowed, accountErrorResponse } from '../_shared/accountManagement.ts'
import { z } from 'npm:zod@3.25.76'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

Deno.serve(withSafeErrors('delete-auth-user', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const caller = await getCaller(req)
    requireRole(caller, ['admin', 'hr_manager'])
    if (!caller.userId) throw new Error('Missing caller')
    const adminClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')
    const parsed = z.object({ user_ids: z.array(z.string().uuid()).min(1).max(100) }).safeParse(await req.json())
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: 'მონაცემები არასწორია' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const user_ids = [...new Set(parsed.data.user_ids)]
    const { data: targetRoles, error: targetError } = await adminClient.from('user_roles').select('role').in('user_id', user_ids)
    if (targetError) throw targetError
    assertTargetAllowed(caller.roles, (targetRoles ?? []).map(row => row.role))
    const { data: admins, error: adminError } = await adminClient.from('user_roles').select('user_id').eq('role', 'admin')
    if (adminError) throw adminError
    const blocked = deletionBlock(caller.userId, user_ids, (admins ?? []).map(a => a.user_id))
    if (blocked) return new Response(JSON.stringify({ error: 'მოთხოვნის შესრულება დაუშვებელია' }), {
      status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

    const results: { id: string; success: boolean; error?: string }[] = []

    for (const uid of user_ids) {
      const { error } = await adminClient.auth.admin.deleteUser(uid)
      if (error) {
        console.error(`Failed to delete auth user ${uid}:`, error.message)
        results.push({ id: uid, success: false, error: 'წაშლა ვერ მოხერხდა' })
      } else {
        console.log(`Successfully deleted auth user ${uid}`)
        results.push({ id: uid, success: true })
      }
    }

    return new Response(JSON.stringify({ results }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return accountErrorResponse(error, corsHeaders)
  }
}))
