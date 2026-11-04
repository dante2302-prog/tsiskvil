import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { checkRateLimit, getClientIP, rateLimitResponse, getRateLimitHeaders, RATE_LIMITS } from "../_shared/rate-limiter.ts";

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation
function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 255;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Apply strict rate limiting - 3 requests per 5 minutes per IP (VERY_STRICT)
  const clientIp = getClientIP(req);
  const rateLimitResult = await checkRateLimit(`admin-reset:${clientIp}`, RATE_LIMITS.VERY_STRICT);
  
  if (!rateLimitResult.allowed) {
    console.log(`Rate limit exceeded for admin password reset from IP: ${clientIp}`);
    return rateLimitResponse(rateLimitResult, corsHeaders);
  }

  try {
    // ===== AUTHENTICATION CHECK =====
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('Missing or invalid Authorization header for admin-reset-password');
      return new Response(
        JSON.stringify({ error: "Unauthorized - Missing authentication" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Create client with user's auth token for validation
    const supabaseAuth = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Validate JWT and get user
    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: authError } = await supabaseAuth.auth.getUser(token);

    if (authError || !userData?.user) {
      console.error('JWT validation failed for admin-reset-password:', authError);
      return new Response(
        JSON.stringify({ error: "Unauthorized - Invalid token" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // ===== ADMIN ROLE CHECK =====
    const { data: userRoles, error: rolesError } = await supabaseAuth
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id);

    if (rolesError) {
      console.error('Error fetching user roles for admin-reset-password:', rolesError);
      return new Response(
        JSON.stringify({ error: "Failed to verify permissions" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const hasPermission = userRoles?.some(r => r.role === 'admin' || r.role === 'hr_manager');
    if (!hasPermission) {
      console.error(`User ${userData.user.email} attempted admin password reset without required role`);
      return new Response(
        JSON.stringify({ error: "Forbidden - Admin or HR Manager access required" }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`Admin password reset initiated by admin user: ${userData.user.email}`);

    const { email } = await req.json();

    if (!email || !validateEmail(email)) {
      return new Response(
        JSON.stringify({ error: "Valid email is required" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders, ...getRateLimitHeaders(rateLimitResult) } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // Find auth user by email
    const admin = (supabase.auth as any).admin;
    let authUser: any = null;

    if (admin?.getUserByEmail) {
      const { data } = await admin.getUserByEmail(email);
      authUser = data?.user ?? null;
    } else {
      const { data } = await admin.listUsers({ page: 1, perPage: 1000 });
      authUser = data?.users?.find((u: any) => (u.email ?? "").toLowerCase() === email.toLowerCase()) ?? null;
    }

    if (!authUser) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Generate new password
    const newPassword = `Temp${crypto.randomUUID().replace(/-/g, "").slice(0, 8)}!`;

    // Update password
    const { error: updateError } = await admin.updateUserById(authUser.id, {
      password: newPassword,
    });

    if (updateError) {
      console.error("Error updating password:", updateError);
      throw updateError;
    }

    console.log(`Password reset successfully for ${email}`);

    return new Response(
      JSON.stringify({
        success: true,
        email: email,
        newPassword: newPassword,
        message: "Password has been reset successfully"
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );

  } catch (error: any) {
    console.error("Error in admin-reset-password:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
