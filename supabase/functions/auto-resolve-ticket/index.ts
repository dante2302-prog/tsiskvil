import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getCaller, authErrorResponse } from "../_shared/authz.ts";
import { checkRateLimit, rateLimitResponse } from "../_shared/rate-limiter.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Safe tables and allowed operations for auto-resolve
const SAFE_TABLES = ["attendance", "leave_requests", "notifications", "support_tickets", "tasks"];

// Execute a safe SDK operation instead of raw SQL
async function executeSafeAction(
  supabase: any,
  action: { table: string; type: string; filters?: Record<string, any>; values?: Record<string, any>; description: string }
): Promise<{ status: string; reason?: string }> {
  // Validate table
  if (!SAFE_TABLES.includes(action.table)) {
    return { status: "skipped", reason: "ცხრილი არ არის ნებადართული" };
  }

  // Block sensitive fields
  const FORBIDDEN_FIELDS = ["personal_id", "bank_account", "salary", "phone", "password", "email"];
  const allFields = { ...action.filters, ...action.values };
  for (const field of Object.keys(allFields || {})) {
    if (FORBIDDEN_FIELDS.some(f => field.toLowerCase().includes(f))) {
      return { status: "blocked", reason: "სენსიტიური ველის შეცვლა აკრძალულია" };
    }
  }

  try {
    if (action.type === "update" && action.filters && action.values) {
      let query = supabase.from(action.table).update(action.values);
      for (const [key, value] of Object.entries(action.filters)) {
        query = query.eq(key, value);
      }
      const { error } = await query;
      if (error) return { status: "failed", reason: error.message };
      return { status: "executed" };
    }

    if (action.type === "insert" && action.values) {
      const { error } = await supabase.from(action.table).insert(action.values);
      if (error) return { status: "failed", reason: error.message };
      return { status: "executed" };
    }

    return { status: "skipped", reason: "მხოლოდ update და insert ოპერაციებია ნებადართული" };
  } catch (e) {
    return { status: "failed", reason: String(e) };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  let caller;
  try {
    caller = await getCaller(req);
  } catch (e) {
    return authErrorResponse(e, corsHeaders)!;
  }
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
    const { data: ticket, error: ticketErr } = await caller.userClient!
      .from("support_tickets")
      .select("*")
      .eq("id", ticketId)
      .maybeSingle();
    if (ticketErr || !ticket || (!isPrivileged && ticket.created_by !== caller.userId)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
      "type": "update" ან "insert",
      "filters": {"id": "some-uuid"},
      "values": {"status": "new-value"}
    }
  ],
  "recommendations": "დამატებითი რეკომენდაციები ქართულად"
}

ᲛᲜᲘᲨᲕᲜᲔᲚᲝᲕᲐᲜᲘ წესები:
- ნებადართული ცხრილები: attendance, leave_requests, notifications, support_tickets, tasks
- არასდროს შეცვალო პერსონალური ინფორმაცია (personal_id, bank_account, salary, phone, email)
- არასდროს წაშალო ჩანაწერი (delete ოპერაცია აკრძალულია)
- მხოლოდ უსაფრთხო ოპერაციები: სტატუსის შეცვლა, check-out დამატება, შეტყობინების შექმნა
- filters ობიექტში მიუთითე eq ფილტრები (მაგ. {"id": "uuid-value"})
- values ობიექტში მიუთითე შესაცვლელი ველები
- თუ პრობლემა ვერ გადაიჭრება ავტომატურად, canAutoResolve უნდა იყოს false`
          },
          {
            role: "user",
            content: `ტიკეტის ინფორმაცია:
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
                        type: { type: "string", enum: ["update", "insert"] },
                        filters: { type: "object" },
                        values: { type: "object" }
                      },
                      required: ["description", "table", "type"]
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

    // 4. Execute safe actions via SDK (no raw SQL)
    const actionsTaken: any[] = [];

    // Only Admin/HR callers may trigger automatic data changes.
    if (isPrivileged && result.canAutoResolve && result.actions?.length > 0) {
      for (const action of result.actions) {
        const execResult = await executeSafeAction(supabase, action);
        actionsTaken.push({ ...action, ...execResult });
      }
    }

    const allExecuted = actionsTaken.length > 0 && actionsTaken.every(a => a.status === "executed");

    // 5. Update ticket with AI results
    const updateData: any = {
      ai_diagnosis: result.diagnosis + (result.recommendations ? "\n\nრეკომენდაციები: " + result.recommendations : ""),
      ai_actions_taken: actionsTaken,
      ai_resolved: allExecuted,
    };

    if (allExecuted) {
      updateData.status = "resolved";
      updateData.resolved_at = new Date().toISOString();
      updateData.resolution_notes = "🤖 AI ავტომატურად გადაწყვეტა: " + actionsTaken.map(a => a.description).join("; ");
    } else if (result.canAutoResolve) {
      updateData.status = "in_progress";
      updateData.resolution_notes = "🤖 AI ცდილობდა ავტომატურ გადაწყვეტას, მაგრამ ზოგიერთი მოქმედება ვერ შესრულდა";
    }

    await supabase.from("support_tickets").update(updateData).eq("id", ticketId);

    const responseBody = isPrivileged
      ? { diagnosis: result.diagnosis, recommendations: result.recommendations, canAutoResolve: result.canAutoResolve, actionsTaken, resolved: allExecuted }
      : { diagnosis: result.diagnosis, recommendations: result.recommendations, canAutoResolve: false, actionsTaken: [], resolved: false };
    return new Response(JSON.stringify(responseBody), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("auto-resolve error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
