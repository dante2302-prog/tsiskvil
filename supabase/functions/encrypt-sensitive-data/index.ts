import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Get encryption key from secrets
const ENCRYPTION_KEY = Deno.env.get("ENCRYPTION_KEY");

async function getKey(): Promise<CryptoKey> {
  if (!ENCRYPTION_KEY) {
    throw new Error("ENCRYPTION_KEY not configured");
  }
  
  // Convert hex string to bytes
  const keyBytes = new Uint8Array(
    ENCRYPTION_KEY.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16))
  );
  
  return await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encrypt(plaintext: string): Promise<{ ciphertext: string; iv: string }> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoder = new TextEncoder();
  
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );
  
  return {
    ciphertext: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
    iv: btoa(String.fromCharCode(...iv))
  };
}

async function decrypt(ciphertext: string, iv: string): Promise<string> {
  const key = await getKey();
  const decoder = new TextDecoder();
  
  const ciphertextBytes = Uint8Array.from(atob(ciphertext), c => c.charCodeAt(0));
  const ivBytes = Uint8Array.from(atob(iv), c => c.charCodeAt(0));
  
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: ivBytes },
    key,
    ciphertextBytes
  );
  
  return decoder.decode(decrypted);
}

serve(withSafeErrors('encrypt-sensitive-data', async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "No authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Verify user and check if admin
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if user is admin
    const { data: roles } = await supabaseClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const isAdmin = roles?.some(r => r.role === "admin");
    
    if (!isAdmin) {
      return new Response(
        JSON.stringify({ error: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { action, employee_id, data, fields } = await req.json();

    if (action === "encrypt") {
      // Encrypt sensitive data and store
      const encryptedData: Record<string, string> = {};
      
      for (const [field, value] of Object.entries(data || {})) {
        if (value !== undefined && value !== null && value !== "") {
          const encrypted = await encrypt(String(value));
          encryptedData[`encrypted_${field}`] = JSON.stringify(encrypted);
        }
      }

      // Upsert encrypted data
      const { error: upsertError } = await supabaseClient
        .from("encrypted_employee_data")
        .upsert({
          employee_id,
          ...encryptedData,
          updated_at: new Date().toISOString()
        }, { onConflict: "employee_id" });

      if (upsertError) {
        throw upsertError;
      }

      // Log access
      await supabaseClient.from("encryption_access_log").insert({
        user_id: user.id,
        employee_id,
        access_type: "encrypt",
        accessed_fields: Object.keys(data || {}),
        ip_address: req.headers.get("x-forwarded-for") || "unknown",
        user_agent: req.headers.get("user-agent") || "unknown"
      });

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } else if (action === "decrypt") {
      // Fetch and decrypt sensitive data
      const { data: encryptedRecord, error: fetchError } = await supabaseClient
        .from("encrypted_employee_data")
        .select("*")
        .eq("employee_id", employee_id)
        .single();

      if (fetchError && fetchError.code !== "PGRST116") {
        throw fetchError;
      }

      if (!encryptedRecord) {
        return new Response(
          JSON.stringify({ data: null }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const decryptedData: Record<string, string | number> = {};
      const requestedFields = fields || [
        "personal_id", "phone", "email", "address", 
        "salary", "bank_account", "bonus", "pension_amount"
      ];

      for (const field of requestedFields) {
        const encryptedField = `encrypted_${field}`;
        if (encryptedRecord[encryptedField]) {
          try {
            const { ciphertext, iv } = JSON.parse(encryptedRecord[encryptedField]);
            const decrypted = await decrypt(ciphertext, iv);
            
            // Parse numbers for numeric fields
            if (["salary", "bonus", "pension_amount"].includes(field)) {
              decryptedData[field] = parseFloat(decrypted) || 0;
            } else {
              decryptedData[field] = decrypted;
            }
          } catch (e) {
            console.error(`Failed to decrypt ${field}:`, e);
          }
        }
      }

      // Log access
      await supabaseClient.from("encryption_access_log").insert({
        user_id: user.id,
        employee_id,
        access_type: "decrypt",
        accessed_fields: requestedFields,
        ip_address: req.headers.get("x-forwarded-for") || "unknown",
        user_agent: req.headers.get("user-agent") || "unknown"
      });

      return new Response(
        JSON.stringify({ data: decryptedData }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );

    } else {
      return new Response(
        JSON.stringify({ error: "Invalid action" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

  } catch (error: unknown) {
    console.error("Encryption error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}));
