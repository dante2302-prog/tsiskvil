import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_ROLES = ["admin", "hr_manager", "department_manager", "employee"] as const;
type SystemRole = typeof SYSTEM_ROLES[number];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    if (!token) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await authClient.auth.getUser(token);
    const callerUserId = userData?.user?.id;

    if (userError || !callerUserId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { targetUserId, role } = await req.json() as { targetUserId?: string; role?: SystemRole };

    if (!targetUserId || !SYSTEM_ROLES.includes(role as SystemRole)) {
      return new Response(JSON.stringify({ error: "Invalid request" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: callerRoles, error: callerRolesError } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", callerUserId);

    if (callerRolesError) throw callerRolesError;

    const isAdmin = (callerRoles || []).some((r: any) => r.role === "admin");
    const isHr = (callerRoles || []).some((r: any) => r.role === "hr_manager");

    if (!isAdmin && !isHr) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!isAdmin && (role === "admin" || role === "hr_manager")) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (targetUserId === callerUserId && isAdmin && role !== "admin") {
      return new Response(JSON.stringify({ error: "Cannot self-demote" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: targetRoles } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", targetUserId);

    const targetIsAdmin = (targetRoles || []).some((r: any) => r.role === "admin");
    if (targetIsAdmin && role !== "admin") {
      const { count, error: adminCountError } = await adminClient
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin");

      if (adminCountError) throw adminCountError;
      if ((count || 0) <= 1) {
        return new Response(JSON.stringify({ error: "Cannot remove last admin" }), {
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
    console.error("manage-user-role error", error);
    return new Response(JSON.stringify({ error: "Role update failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});