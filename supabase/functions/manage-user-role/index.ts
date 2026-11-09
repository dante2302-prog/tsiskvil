import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getCaller, requireRole } from "../_shared/authz.ts";
import { assertTargetAllowed, accountErrorResponse } from "../_shared/accountManagement.ts";
import { z } from "npm:zod@3.25.76";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_ROLES = ["admin", "hr_manager", "department_manager", "employee"] as const;
type SystemRole = typeof SYSTEM_ROLES[number];

serve(withSafeErrors('manage-user-role', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const caller = await getCaller(req);
    requireRole(caller, ['admin', 'hr_manager']);
    const callerUserId = caller.userId;
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const parsed = z.object({ targetUserId: z.string().uuid(), role: z.enum(SYSTEM_ROLES) }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) return new Response(JSON.stringify({ error: "მონაცემები არასწორია" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
    const { targetUserId, role } = parsed.data;
    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const isAdmin = caller.roles.includes('admin');

    if (!isAdmin && (role === "admin" || role === "hr_manager")) {
      return new Response(JSON.stringify({ error: "წვდომა შეზღუდულია" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (targetUserId === callerUserId && isAdmin && role !== "admin") {
      return new Response(JSON.stringify({ error: "მოთხოვნის შესრულება დაუშვებელია" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: targetRoles, error: targetRolesError } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", targetUserId);

    if (targetRolesError) throw targetRolesError;
    assertTargetAllowed(caller.roles, (targetRoles ?? []).map(row => row.role));

    const targetIsAdmin = (targetRoles || []).some((r: any) => r.role === "admin");
    if (targetIsAdmin && role !== "admin") {
      const { count, error: adminCountError } = await adminClient
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");

      if (adminCountError) throw adminCountError;
      if ((count || 0) <= 1) {
        return new Response(JSON.stringify({ error: "მოთხოვნის შესრულება დაუშვებელია" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { error: deleteError } = await adminClient
      .from("user_roles")
      .delete()
      .eq("user_id", targetUserId)
      .in("role", SYSTEM_ROLES as unknown as string[]);

    if (deleteError) throw deleteError;

    const rolesToInsert = role === "employee"
      ? [{ user_id: targetUserId, role: "employee" }]
      : [{ user_id: targetUserId, role: "employee" }, { user_id: targetUserId, role }];

    const { error: insertError } = await adminClient
      .from("user_roles")
      .insert(rolesToInsert);

    if (insertError) throw insertError;

    return new Response(JSON.stringify({ ok: true, role }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return accountErrorResponse(error, corsHeaders);
  }
}));
