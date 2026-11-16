import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { checkRateLimit, getClientIP, rateLimitResponse, RATE_LIMITS } from "../_shared/rate-limiter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

interface ProvisionRequest {
  companyName?: string;
  identificationCode?: string;
  legalAddress?: string;
  physicalAddress?: string;
  companyPhone?: string;
  adminFullName?: string;
  adminEmail?: string;
  adminPassword?: string;
}

serve(withSafeErrors('provision-tenant', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const clientIP = getClientIP(req);
  const rl = await checkRateLimit(`provision-tenant:${clientIP}`, RATE_LIMITS.STRICT);
  if (!rl.allowed) return rateLimitResponse(rl, corsHeaders);

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // Only allowed while the installation has no administrator yet
    const { data: anyAdmin, error: adminErr } = await admin.rpc("has_any_admin");
    if (adminErr) throw adminErr;
    if (anyAdmin === true) {
      return json({ error: "already_provisioned" }, 409);
    }

    const body = (await req.json()) as ProvisionRequest;
    const companyName = (body.companyName ?? "").trim();
    const identificationCode = (body.identificationCode ?? "").trim();
    const legalAddress = (body.legalAddress ?? "").trim();
    const physicalAddress = (body.physicalAddress ?? legalAddress).trim();
    const companyPhone = (body.companyPhone ?? "").trim() || null;
    const adminFullName = (body.adminFullName ?? "").trim();
    const adminEmail = (body.adminEmail ?? "").trim().toLowerCase();
    const adminPassword = body.adminPassword ?? "";

    const errors: string[] = [];
    if (companyName.length < 2) errors.push("companyName");
    if (identificationCode.length < 4) errors.push("identificationCode");
    if (legalAddress.length < 3) errors.push("legalAddress");
    if (adminFullName.length < 2) errors.push("adminFullName");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(adminEmail)) errors.push("adminEmail");
    if (adminPassword.length < 8) errors.push("adminPassword");
    if (errors.length) return json({ error: "validation_failed", fields: errors }, 400);

    // 1) Auth user
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { full_name: adminFullName },
    });
    if (createErr || !created?.user) {
      console.error("createUser failed", createErr);
      return json({ error: "user_creation_failed" }, 400);
    }
    const userId = created.user.id;

    // 2) Admin role (advisory-locked, rejects if an admin appeared meanwhile)
    const { data: bootstrapped, error: roleErr } = await admin.rpc("bootstrap_admin_role", {
      p_user_id: userId,
    });
    if (roleErr) throw roleErr;
    if (bootstrapped !== true) {
      await admin.auth.admin.deleteUser(userId);
      return json({ error: "already_provisioned" }, 409);
    }

    // 3) Company record
    const { data: company, error: companyErr } = await admin
      .from("companies")
      .insert({
        company_name: companyName,
        identification_code: identificationCode,
        contact_person: adminFullName,
        email: adminEmail,
        phone: companyPhone,
        legal_address: legalAddress,
        physical_address: physicalAddress || legalAddress,
        is_active: true,
        created_by: userId,
      })
      .select("id")
      .single();
    if (companyErr) throw companyErr;

    // 4) Baseline reference data
    const { data: seeded, error: seedErr } = await admin.rpc("seed_tenant_defaults", {
      p_company_id: company.id,
      p_user_id: userId,
    });
    if (seedErr) throw seedErr;
    const branchId = (seeded as { branch_id?: string } | null)?.branch_id ?? null;

    // 5) Employee card for the owner
    const { error: empErr } = await admin.from("employees").insert({
      full_name: adminFullName,
      email: adminEmail,
      position: "ადმინისტრატორი",
      department: "ადმინისტრაცია",
      status: "active",
      hire_date: new Date().toISOString().slice(0, 10),
      user_id: userId,
      branch_id: branchId,
      created_by: userId,
      has_changed_password: true,
    });
    if (empErr) console.error("employee insert failed", empErr);

    // 6) HR role in addition to admin (owner manages everything)
    await admin.from("user_roles").insert({ user_id: userId, role: "hr_manager" });

    return json({ success: true, companyId: company.id, branchId });
  } catch (e) {
    console.error("provision-tenant error", e);
    return json({ error: "provisioning_failed" }, 500);
  }
}));
