import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getCaller, requireRole, authErrorResponse } from "../_shared/authz.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEMO_EMAIL = "demo@talentos.ge";
const DEMO_PASSWORD = Deno.env.get("DEMO_USER_PASSWORD");
const DEMO_ROLE = "hr_manager";

serve(withSafeErrors('demo-provision', async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Only an authenticated admin may (re)provision the demo account.
    const caller = await getCaller(req);
    requireRole(caller, ["admin"]);
    if (!DEMO_PASSWORD) {
      return new Response(JSON.stringify({ error: "Demo provisioning disabled" }), {
        status: 503, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Find existing demo user
    const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (listErr) throw listErr;

    let user = list.users.find((u) => u.email?.toLowerCase() === DEMO_EMAIL);

    if (!user) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: "Demo User", is_demo: true },
      });
      if (createErr) throw createErr;
      user = created.user;
    } else {
      const { error: updErr } = await admin.auth.admin.updateUserById(user.id, {
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: { ...(user.user_metadata ?? {}), full_name: "Demo User", is_demo: true },
      });
      if (updErr) throw updErr;
    }

    // Ensure role
    const { error: roleErr } = await admin
      .from("user_roles")
      .upsert({ user_id: user!.id, role: DEMO_ROLE }, { onConflict: "user_id,role" });
    if (roleErr) throw roleErr;

    return new Response(
      JSON.stringify({ success: true, user_id: user!.id, email: DEMO_EMAIL, role: DEMO_ROLE }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } },
    );
  } catch (error: unknown) {
    const denied = authErrorResponse(error, corsHeaders);
    if (denied) return denied;
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("demo-provision failed:", message);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
}));
