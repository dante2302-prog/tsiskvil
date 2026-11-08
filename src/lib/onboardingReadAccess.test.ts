import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Opt-in integration check: reads the deployed policies, never changes records.
describe.skipIf(process.env.RUN_ONBOARDING_POLICY_TESTS !== "1")("live onboarding access", () => {
  const result = JSON.parse(execFileSync("lovable", ["supabase", "query", "--json",
    "select tablename, policyname, cmd, roles::text as roles, qual from pg_policies where tablename in ('onboarding_tasks','onboarding_templates','onboarding_task_completion','employee_onboarding') order by 1,2",
  ], { encoding: "utf8" })) as { rows: Array<{ tablename: string; policyname: string; cmd: string; roles: string; qual: string }> };

  it("allows task SELECT only for authenticated callers", () => {
    expect(result.rows.filter((p) => p.tablename === "onboarding_tasks")).toEqual([{
      tablename: "onboarding_tasks", policyname: "Authenticated can view onboarding tasks",
      cmd: "SELECT", roles: "{authenticated}", qual: "true",
    }]);
  });

  it("keeps HR and admin template management unchanged, without widening template reads", () => {
    expect(result.rows.filter((p) => p.tablename === "onboarding_templates")).toEqual([{
      tablename: "onboarding_templates", policyname: "HR and admins can manage onboarding templates",
      cmd: "ALL", roles: "{public}",
      qual: "(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))",
    }]);
  });

  it("preserves both personal onboarding tables and their original policies", () => {
    expect(result.rows.filter((p) => ["employee_onboarding", "onboarding_task_completion"].includes(p.tablename))).toEqual([
      { tablename: "employee_onboarding", policyname: "Employees can view their own onboarding", cmd: "SELECT", roles: "{public}", qual: "(employee_id = get_current_employee_id())" },
      { tablename: "employee_onboarding", policyname: "HR and admins can view all onboarding", cmd: "SELECT", roles: "{public}", qual: "(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))" },
      { tablename: "onboarding_task_completion", policyname: "Employees can update their task completion", cmd: "ALL", roles: "{public}", qual: "(employee_id = get_current_employee_id())" },
      { tablename: "onboarding_task_completion", policyname: "HR can manage task completion", cmd: "ALL", roles: "{public}", qual: "(has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))" },
    ]);
  });
});