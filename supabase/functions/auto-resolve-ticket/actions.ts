import { z } from 'npm:zod@3.25.76';

// Only these reviewed update pairs are executable; leave decisions use their own workflow.
const ActionSchema = z.object({
  description: z.string().min(1).max(500),
  type: z.literal('update'),
  filters: z.object({ id: z.string().uuid() }).strict(),
}).and(z.discriminatedUnion('table', [
  z.object({ table: z.literal('attendance'), values: z.object({ check_out: z.string().datetime({ offset: true }) }).strict() }),
  z.object({ table: z.literal('tasks'), values: z.object({ status: z.enum(['todo', 'in_progress', 'done']) }).strict() }),
  z.object({ table: z.literal('support_tickets'), values: z.object({ status: z.enum(['open', 'in_progress', 'resolved', 'closed']) }).strict() }),
]));

export function parseAction(input: unknown) { return ActionSchema.safeParse(input); }
export type TicketAction = z.infer<typeof ActionSchema>;
export type Proposal = TicketAction & { actionId: string; status: 'proposed' | 'executed' };

function encode(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''); }
function decode(value: string) { return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); }
async function key(secret: string) { return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }

export async function signAction(action: TicketAction, ticketId: string, userId: string, secret: string, now = Date.now()) {
  const payload = new TextEncoder().encode(JSON.stringify({ action, ticketId, userId, expires: now + 15 * 60_000 }));
  const signature = await crypto.subtle.sign('HMAC', await key(secret), payload);
  return `${encode(payload)}.${encode(new Uint8Array(signature))}`;
}

export async function verifyAction(token: string, ticketId: string, userId: string, secret: string, now = Date.now()): Promise<TicketAction | null> {
  try {
    if (token.length > 6000) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const payload = decode(parts[0]);
    if (!await crypto.subtle.verify('HMAC', await key(secret), decode(parts[1]), payload)) return null;
    const data = JSON.parse(new TextDecoder().decode(payload));
    if (data.ticketId !== ticketId || data.userId !== userId || !Number.isFinite(data.expires) || data.expires <= now) return null;
    const parsed = parseAction(data.action);
    if (!parsed.success) return null;
    if (parsed.data.table === 'support_tickets' && parsed.data.filters.id !== ticketId) return null;
    return parsed.data;
  } catch { return null; }
}