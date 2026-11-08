// Shared server-side authorization for edge functions.
// Never trust user IDs or roles from request bodies — derive them from the JWT.
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2.95.0";
import { timingSafeEqual } from "./timingSafeEqual.ts";

export type Caller = {
  userId: string | null; // null when called by a trusted service (cron, service role)
  roles: string[];
  isService: boolean;
  userClient: SupabaseClient | null; // RLS-scoped client for the caller
};

export class AuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function getCaller(req: Request, opts: { allowService?: boolean } = {}): Promise<Caller> {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) throw new AuthError(401, "Unauthorized");
  const token = auth.slice(7).trim();
  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

  if (opts.allowService && serviceKey && await timingSafeEqual(token, serviceKey)) {
    return { userId: null, roles: [], isService: true, userClient: null };
  }

  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: auth } } });
  let data: any = null, error: unknown = null;
  try {
    ({ data, error } = await userClient.auth.getClaims(token));
  } catch {
    throw new AuthError(401, "Unauthorized");
  }
  const sub = data?.claims?.sub as string | undefined;
  if (error || !sub || data?.claims?.role !== "authenticated") throw new AuthError(401, "Unauthorized");

  const admin = createClient(url, serviceKey);
  const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", sub);
  return { userId: sub, roles: (roleRows ?? []).map((r: { role: string }) => r.role), isService: false, userClient };
}

export function requireRole(caller: Caller, allowed: string[]) {
  if (caller.isService) return;
  if (!caller.roles.some((r) => allowed.includes(r))) throw new AuthError(403, "Forbidden");
}

export function authErrorResponse(e: unknown, cors: Record<string, string>): Response | null {
  if (e instanceof AuthError) {
    return new Response(JSON.stringify({ error: e.status === 401 ? "Unauthorized" : "Forbidden" }), {
      status: e.status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  return null;
}
