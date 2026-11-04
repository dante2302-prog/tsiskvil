import { getCaller, requireRole } from "./authz.ts";
import { timingSafeEqual } from "./timingSafeEqual.ts";

export async function authorizeBackgroundRequest(
  req: Request,
  secrets: { cron?: string; service?: string },
  authorizeUser: (req: Request) => Promise<void>,
): Promise<boolean> {
  const cron = req.headers.get("x-cron-secret");
  if (cron && secrets.cron && await timingSafeEqual(cron, secrets.cron)) return true;
  const authorization = req.headers.get("authorization") ?? "";
  const bearer = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (bearer && secrets.service && await timingSafeEqual(bearer, secrets.service)) return true;
  try {
    await authorizeUser(req);
    return true;
  } catch {
    return false;
  }
}

export async function requireCronAuth(req: Request, cors: Record<string, string>): Promise<Response | null> {
  const authorized = await authorizeBackgroundRequest(req, {
    cron: Deno.env.get("CRON_SECRET"),
    service: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  }, async (request) => {
    const caller = await getCaller(request);
    requireRole(caller, ["admin", "hr_manager"]);
  });
  return authorized ? null : new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401, headers: { ...cors, "Content-Type": "application/json" },
  });
}