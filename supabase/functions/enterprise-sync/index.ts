import { withSafeErrors } from '../_shared/safeErrors.ts';
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";

const headers = { ...corsHeaders, "Access-Control-Allow-Headers": `${corsHeaders["Access-Control-Allow-Headers"] ?? ""}, x-api-key`, "Content-Type": "application/json" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers });

// Only non-sensitive fields are exposed/accepted (no salary, personal ID, bank data).
const FIELDS = "employee_number,full_name,last_name,email,phone,position,department,status,hire_date,termination_date";

const Employee = z.object({
  employee_number: z.string().min(1).max(50),
  full_name: z.string().min(1).max(200),
  last_name: z.string().max(200).optional(),
  email: z.string().email().max(255).optional(),
  phone: z.string().max(50).optional(),
  position: z.string().max(200).optional(),
  department: z.string().max(200).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  hire_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  termination_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
const Body = z.object({ employees: z.array(Employee).min(1).max(500) });

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(withSafeErrors('enterprise-sync', async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const resource = new URL(req.url).pathname.split("/").pop() ?? "";
  let keyId: string | null = null;
  const log = async (status: number, records = 0, error?: string) => {
    await db.from("enterprise_sync_log").insert({ api_key_id: keyId, method: req.method, resource, status_code: status, records, error: error ?? null });
  };
  try {
    const apiKey = req.headers.get("x-api-key");
    if (!apiKey || apiKey.length < 20) return json({ error: "Missing API key" }, 401);
    const { data: key } = await db.from("enterprise_api_keys").select("id,scopes,revoked_at").eq("key_hash", await sha256(apiKey)).maybeSingle();
    if (!key || key.revoked_at) return json({ error: "Invalid API key" }, 401);
    keyId = key.id;
    await db.from("enterprise_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);

    if (req.method === "GET") {
      if (!key.scopes.includes("read")) { await log(403); return json({ error: "Read scope required" }, 403); }
      const since = new URL(req.url).searchParams.get("updated_since");
      let q = db.from("employees").select(`${FIELDS},updated_at`).is("deleted_at", null).order("updated_at", { ascending: false }).limit(1000);
      if (since && !isNaN(Date.parse(since))) q = q.gte("updated_at", since);
      const { data, error } = await q;
      if (error) throw error;
      await log(200, data.length);
      return json({ employees: data });
    }

    if (req.method === "POST") {
      if (!key.scopes.includes("write")) { await log(403); return json({ error: "Write scope required" }, 403); }
      const parsed = Body.safeParse(await req.json().catch(() => null));
      if (!parsed.success) { await log(400, 0, "validation"); return json({ error: parsed.error.flatten() }, 400); }
      let created = 0, updated = 0;
      for (const e of parsed.data.employees) {
        const { data: ex } = await db.from("employees").select("id").eq("employee_number", e.employee_number).is("deleted_at", null).maybeSingle();
        if (ex) { const { error } = await db.from("employees").update(e).eq("id", ex.id); if (error) throw error; updated++; }
        else { const { error } = await db.from("employees").insert({ status: "active", ...e }); if (error) throw error; created++; }
      }
      await log(200, created + updated);
      return json({ created, updated });
    }
    return json({ error: "Method not allowed" }, 405);
  } catch (err) {
    console.error(err);
    await log(500, 0, "internal");
    return json({ error: "Internal error" }, 500);
  }
}));
