import { z } from "npm:zod@3.25.76";
import { AuthError, type Caller, requireRole } from "../_shared/authz.ts";

export function requireDocumentRole(caller: Caller) {
  if (!caller.userId || caller.isService) throw new AuthError(401, "Unauthorized");
  requireRole(caller, ["admin", "hr_manager"]);
}

export const DocumentRequest = z.object({
  templateCode: z.string().trim().min(1).max(100),
  answers: z.record(z.union([z.string().max(10000), z.number().finite(), z.boolean(), z.null()]))
    .refine((answers) => Object.keys(answers).length <= 100),
}).strict();