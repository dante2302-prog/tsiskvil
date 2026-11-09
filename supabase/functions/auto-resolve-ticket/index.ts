import { withSafeErrors } from '../_shared/safeErrors.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCaller, authErrorResponse } from "../_shared/authz.ts";
import { checkRateLimit, rateLimitResponse } from "../_shared/rate-limiter.ts";

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { parseAction, signAction, verifyAction } from './actions.ts';

serve(withSafeErrors('auto-resolve-ticket', async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  let caller;
  try {
    caller = await getCaller(req);
  } catch (e) {
    return authErrorResponse(e, corsHeaders) ?? new Response(null, { status: 500, headers: corsHeaders });
  }
  if (!caller.userClient || !caller.userId) return new Response(null, { status: 401, headers: corsHeaders });
  const userClient = caller.userClient;
  const userId = caller.userId;
  const isPrivileged = caller.roles.some((r) => r === "admin" || r === "hr_manager");

  try {
    const body = await req.json().catch(() => ({}));
    const ticketId = typeof body?.ticketId === "string" && /^[0-9a-f-]{36}$/i.test(body.ticketId) ? body.ticketId : null;
    if (!ticketId) {
      return new Response(JSON.stringify({ error: "ticketId is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const limit = await checkRateLimit(`auto-resolve-ticket:${caller.userId}`, { maxRequests: 10, windowMs: 10 * 60 * 1000 });
    if (!limit.allowed) return rateLimitResponse(limit, corsHeaders);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableKey = Deno.env.get("LOVABLE_API_KEY");

    // 1. Read the ticket with the caller's RLS-scoped client (proves visibility)
    const { data: ticket, error: ticketErr } = await userClient
      .from("support_tickets")
      .select("*")
      .eq("id", ticketId)
      .maybeSingle();
    if (ticketErr || !ticket || (!isPrivileged && ticket.created_by !== caller.userId)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Apply accepts only a signed, caller/ticket-bound action identifier, never client values.
    if (body.actionId !== undefined) {
      if (!isPrivileged || typeof body.actionId !== 'string') {
        return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      const action = await verifyAction(body.actionId, ticketId, userId, serviceKey);
      if (!action) return new Response(JSON.stringify({ error: 'მოქმედება არავალიდურია ან ვადა ამოიწურა' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      let query = userClient.from(action.table).update(action.values).eq('id', action.filters.id);
      if (action.table === 'attendance') query = query.is('check_out', null);
      const { data: changed, error } = await query.select('id').maybeSingle();
      if (error || !changed) {
        console.error('Ticket action denied or unavailable', error);
        return new Response(JSON.stringify({ error: 'მოქმედება ვერ შესრულდა' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ applied: true, actionId: body.actionId }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Service client only after authorization succeeded.
    const supabase = createClient(supabaseUrl, serviceKey);

    // 2. Gather context based on category using SDK (no raw SQL).
    // Staff-wide context is only gathered for Admin/HR callers.
    const context: Record<string, any> = {};

    if (isPrivileged && (ticket.category === "data_issue" || ticket.category === "technical" || ticket.category === "bug")) {
      const [recentAttendance, stuckAttendance, pendingLeaves, incompleteEmployees] = await Promise.all([
        supabase.from("attendance")
          .select("id, employee_id, date, status, check_in, check_out, deleted_at")
          .order("created_at", { ascending: false })
          .limit(20),
        supabase.from("attendance")
          .select("id, employee_id, date, check_in, check_out")
          .is("check_out", null)
          .not("check_in", "is", null)
          .is("deleted_at", null),
        supabase.from("leave_requests")
          .select("id, employee_id, leave_type, status, start_date, end_date")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(20),
        supabase.from("employees")
          .select("id, full_name, department, position, status, email")
          .or("department.is.null,position.is.null")
          .eq("status", "active")
          .limit(20),
      ]);

      context.recentAttendance = recentAttendance.data;
      context.stuckAttendance = stuckAttendance.data;
      context.pendingLeaves = pendingLeaves.data;
      context.incompleteEmployees = incompleteEmployees.data;
    }

    if (isPrivileged && ticket.category === "access") {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .limit(50);
      context.userRoles = roles;
    }

    const [employeeCount, ticketCount] = await Promise.all([
      supabase.from("employees").select("*", { count: "exact", head: true }).eq("status", "active"),
      supabase.from("support_tickets").select("*", { count: "exact", head: true }).eq("status", "open"),
    ]);
    context.totalActiveEmployees = employeeCount.count;
    context.openTicketsCount = ticketCount.count;

    // 3. Send to AI for analysis
    if (!lovableKey) throw new Error("LOVABLE_API_KEY not configured");

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `შენ ხარ HR სისტემის ავტომატური დიაგნოსტიკის და პრობლემების გადაწყვეტის AI ასისტენტი.
შენი ამოცანაა:
1. გაანალიზო ტიკეტის აღწერა და მონაცემთა ბაზის კონტექსტი
2. დაადგინო პრობლემის მიზეზი
3. შემოგთავაზო კონკრეტული მოქმედებები (SDK ოპერაციები, არა SQL)

პასუხი ᲣᲜᲓᲐ იყოს JSON ფორმატში:
{
  "diagnosis": "პრობლემის აღწერა ქართულად",
  "canAutoResolve": true/false,
  "actions": [
    {
      "description": "რას აკეთებს ეს ოპერაცია",
      "table": "ცხრილის სახელი",
      "type": "update",
      "filters": {"id": "some-uuid"},
      "values": {"status": "new-value"}
    }
  ],
  "recommendations": "დამატებითი რეკომენდაციები ქართულად"
}

ᲛᲜᲘᲨᲕᲜᲔᲚᲝᲕᲐᲜᲘ წესები:
- ნებადართულია მხოლოდ: attendance.check_out (ISO timestamp), tasks.status (todo/in_progress/done), support_tickets.status (open/in_progress/resolved/closed)
- ყველა მოქმედება არის update; filters შეიცავს მხოლოდ ერთ id UUID-ს; values მხოლოდ ერთ დაშვებულ ველს
- არასდროს შეცვალო პერსონალური ინფორმაცია (personal_id, bank_account, salary, phone, email)
- არასდროს წაშალო ჩანაწერი (delete ოპერაცია აკრძალულია)
- მხოლოდ უსაფრთხო ოპერაციები: დაშვებული სტატუსის შეცვლა ან check-out დამატება
- filters ობიექტში მიუთითე eq ფილტრები (მაგ. {"id": "uuid-value"})
- values ობიექტში მიუთითე შესაცვლელი ველები
- თუ პრობლემა ვერ გადაიჭრება ავტომატურად, canAutoResolve უნდა იყოს false`
          },
          {
            role: "user",
            content: `ტიკეტის ინფორმაცია:
ID: ${ticketId}
სათაური: ${ticket.title}
აღწერა: ${ticket.description}
კატეგორია: ${ticket.category}
პრიორიტეტი: ${ticket.priority}

მონაცემთა ბაზის კონტექსტი:
${JSON.stringify(context, null, 2)}`
          }
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "diagnose_and_resolve",
              description: "Diagnose the issue and provide resolution actions",
              parameters: {
                type: "object",
                properties: {
                  diagnosis: { type: "string", description: "Problem diagnosis in Georgian" },
                  canAutoResolve: { type: "boolean" },
                  actions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        description: { type: "string" },
                        table: { type: "string" },
                        type: { type: "string", enum: ["update"] },
                        filters: { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false },
                        values: { type: "object", properties: { status: { type: "string" }, check_out: { type: "string" } }, additionalProperties: false }
                      },
                      required: ["description", "table", "type", "filters", "values"]
                    }
                  },
                  recommendations: { type: "string" }
                },
                required: ["diagnosis", "canAutoResolve", "actions", "recommendations"]
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "diagnose_and_resolve" } }
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      const body = await aiResponse.text();
      if (status === 429) {
        return new Response(JSON.stringify({ error: "AI სერვისი გადატვირთულია, სცადეთ მოგვიანებით" }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI კრედიტები ამოწურულია" }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      throw new Error(`AI gateway error: ${status} ${body}`);
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    
    let result;
    try {
      result = JSON.parse(toolCall?.function?.arguments || "{}");
    } catch {
      throw new Error("AI response parsing failed");
    }

    // Analysis is read-only: no AI-suggested writes and no ticket status changes.
    const proposedActions = [];
    if (isPrivileged && Array.isArray(result.actions)) {
      for (const input of result.actions.slice(0, 10)) {
        const parsed = parseAction(input);
        if (!parsed.success) continue;
        const action = parsed.data;
        if (action.table === 'support_tickets' && action.filters.id !== ticketId) continue;
        proposedActions.push({ ...action, actionId: await signAction(action, ticketId, userId, serviceKey), status: 'proposed' });
      }
    }
    return new Response(JSON.stringify({ diagnosis: result.diagnosis, recommendations: result.recommendations, proposedActions, resolved: false }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (e) {
    console.error("auto-resolve error:", e);
    return new Response(JSON.stringify({ error: "მოთხოვნის დამუშავება ვერ მოხერხდა" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
