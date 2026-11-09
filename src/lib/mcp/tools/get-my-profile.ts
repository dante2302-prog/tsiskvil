import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_my_profile",
  title: "Get my employee profile",
  description: "Return the signed-in user's employee card (name, position, department, status).",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { data, error } = await supabaseForUser(ctx)
      .from("employees")
      .select("id, full_name, email, position, department, status")
      .eq("user_id", ctx.getUserId())
      .maybeSingle();
    if (error) { console.error('MCP profile lookup failed', error); return { content: [{ type: "text", text: "მოთხოვნა ვერ შესრულდა" }], isError: true }; }
    if (!data) return { content: [{ type: "text", text: "No employee record found for this user." }], isError: true };
    const profile = {
      id: data.id, full_name: data.full_name, email: data.email,
      position: data.position, department: data.department ?? null, status: data.status ?? null,
    };
    return { content: [{ type: "text", text: JSON.stringify(profile) }], structuredContent: { profile } };
  },
});
