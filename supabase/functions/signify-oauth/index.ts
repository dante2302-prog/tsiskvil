import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SIGNIFY_TOKEN_URL = "https://portal.signifyapp.com/oauth/token";
const SIGNIFY_USERINFO_URL = "https://portal.signifyapp.com/oauth/userinfo";
const SIGNIFY_INTROSPECT_URL = "https://portal.signifyapp.com/oauth/introspect";

function getBasicAuth(): string {
  const clientId = Deno.env.get("SIGNIFY_OAUTH_CLIENT_ID")!;
  const clientSecret = Deno.env.get("SIGNIFY_OAUTH_CLIENT_SECRET")!;
  return btoa(`${clientId}:${clientSecret}`);
}

Deno.serve(withSafeErrors('signify-oauth', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = claimsData.claims.sub;

    const body = await req.json();
    const { action } = body;

    // ACTION: exchange — exchange authorization code for tokens
    if (action === "exchange") {
      const { code, code_verifier, redirect_uri, state } = body;

      if (!code || !code_verifier || !redirect_uri) {
        return new Response(
          JSON.stringify({ error: "Missing code, code_verifier, or redirect_uri" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const params = new URLSearchParams();
      params.append("grant_type", "authorization_code");
      params.append("code", code);
      params.append("redirect_uri", redirect_uri);
      params.append("code_verifier", code_verifier);
      if (state) params.append("state", state);

      const tokenRes = await fetch(SIGNIFY_TOKEN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${getBasicAuth()}`,
        },
        body: params.toString(),
      });

      const tokenData = await tokenRes.json();

      if (!tokenRes.ok || !tokenData.access_token) {
        console.error("Signify token exchange failed:", tokenData);
        return new Response(
          JSON.stringify({ error: "Token exchange failed", details: tokenData }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get user info from Signify
      const userInfoRes = await fetch(SIGNIFY_USERINFO_URL, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      });
      const userInfo = userInfoRes.ok ? await userInfoRes.json() : null;

      // Calculate expiry
      const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

      // Upsert token record
      const serviceClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );

      const { error: upsertError } = await serviceClient
        .from("signify_user_tokens")
        .upsert(
          {
            user_id: userId,
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token,
            token_expires_at: expiresAt,
            signify_user_id: userInfo?.sub || null,
            signify_email: userInfo?.email || null,
            signify_name: userInfo?.name || null,
          },
          { onConflict: "user_id" }
        );

      if (upsertError) {
        console.error("Failed to store tokens:", upsertError);
        return new Response(
          JSON.stringify({ error: "Failed to store tokens" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          signify_email: userInfo?.email || null,
          signify_name: userInfo?.name || null,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ACTION: refresh — refresh the access token
    if (action === "refresh") {
      const serviceClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );

      const { data: tokenRecord, error: fetchError } = await serviceClient
        .from("signify_user_tokens")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (fetchError || !tokenRecord) {
        return new Response(
          JSON.stringify({ error: "No Signify account linked" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const params = new URLSearchParams();
      params.append("grant_type", "refresh_token");
      params.append("refresh_token", tokenRecord.refresh_token);

      const tokenRes = await fetch(SIGNIFY_TOKEN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${getBasicAuth()}`,
        },
        body: params.toString(),
      });

      const tokenData = await tokenRes.json();

      if (!tokenRes.ok || !tokenData.access_token) {
        console.error("Signify token refresh failed:", tokenData);
        // If refresh fails, the link is broken
        await serviceClient.from("signify_user_tokens").delete().eq("user_id", userId);
        return new Response(
          JSON.stringify({ error: "Token refresh failed, account unlinked" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

      await serviceClient
        .from("signify_user_tokens")
        .update({
          access_token: tokenData.access_token,
          refresh_token: tokenData.refresh_token || tokenRecord.refresh_token,
          token_expires_at: expiresAt,
        })
        .eq("user_id", userId);

      return new Response(
        JSON.stringify({ success: true, access_token: tokenData.access_token, expires_at: expiresAt }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ACTION: get-token — get a valid access token (auto-refresh if expired)
    if (action === "get-token") {
      const serviceClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );

      const { data: tokenRecord, error: fetchError } = await serviceClient
        .from("signify_user_tokens")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (fetchError || !tokenRecord) {
        return new Response(
          JSON.stringify({ error: "No Signify account linked", linked: false }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if token is expired (with 60s buffer)
      const expiresAt = new Date(tokenRecord.token_expires_at);
      if (expiresAt.getTime() - 60000 < Date.now()) {
        // Token expired, refresh it
        const params = new URLSearchParams();
        params.append("grant_type", "refresh_token");
        params.append("refresh_token", tokenRecord.refresh_token);

        const tokenRes = await fetch(SIGNIFY_TOKEN_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Authorization: `Basic ${getBasicAuth()}`,
          },
          body: params.toString(),
        });

        const tokenData = await tokenRes.json();

        if (!tokenRes.ok || !tokenData.access_token) {
          await serviceClient.from("signify_user_tokens").delete().eq("user_id", userId);
          return new Response(
            JSON.stringify({ error: "Token refresh failed, account unlinked", linked: false }),
            { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const newExpiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString();

        await serviceClient
          .from("signify_user_tokens")
          .update({
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token || tokenRecord.refresh_token,
            token_expires_at: newExpiresAt,
          })
          .eq("user_id", userId);

        return new Response(
          JSON.stringify({
            linked: true,
            access_token: tokenData.access_token,
            signify_email: tokenRecord.signify_email,
            signify_name: tokenRecord.signify_name,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          linked: true,
          access_token: tokenRecord.access_token,
          signify_email: tokenRecord.signify_email,
          signify_name: tokenRecord.signify_name,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ACTION: status — check if user has linked account
    if (action === "status") {
      const { data, error } = await supabase
        .from("signify_user_tokens")
        .select("signify_email, signify_name, token_expires_at")
        .eq("user_id", userId)
        .maybeSingle();

      return new Response(
        JSON.stringify({
          linked: !!data,
          signify_email: data?.signify_email || null,
          signify_name: data?.signify_name || null,
          token_expires_at: data?.token_expires_at || null,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ACTION: unlink — remove linked Signify account
    if (action === "unlink") {
      const { error } = await supabase
        .from("signify_user_tokens")
        .delete()
        .eq("user_id", userId);

      if (error) {
        return new Response(
          JSON.stringify({ error: "Failed to unlink" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ACTION: get-authorize-url — generate PKCE authorize URL
    if (action === "get-authorize-url") {
      const { redirect_uri } = body;
      const clientId = Deno.env.get("SIGNIFY_OAUTH_CLIENT_ID")!;

      return new Response(
        JSON.stringify({
          authorize_url: "https://portal.signifyapp.com/oauth/authorize",
          client_id: clientId,
          redirect_uri,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Unknown action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("signify-oauth error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));
