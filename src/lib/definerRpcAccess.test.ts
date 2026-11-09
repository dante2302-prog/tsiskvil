import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Read-only deployed-definition/ACL regressions. Runtime write tests are performed
// separately via the write-capable data tool in a rollback-only transaction.
describe.skipIf(process.env.RUN_DEFINER_RPC_TESTS !== "1")("live SECURITY DEFINER authorization", () => {
  const { rows } = JSON.parse(execFileSync("lovable", ["supabase", "query", "--json", "SELECT p.proname AS name,pg_get_functiondef(p.oid) AS definition,has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated,has_function_privilege('anon',p.oid,'EXECUTE') AS anon,has_function_privilege('service_role',p.oid,'EXECUTE') AS service FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'"], { encoding: "utf8" })) as { rows: Array<{ name: string; definition: string; authenticated: boolean; anon: boolean; service: boolean }> };
  function fn(name: string) {
    const result = rows.find(row => row.name === name);
    if (!result) throw new Error(`Missing deployed function ${name}`);
    return result;
  }
  for (const name of ["soft_delete_record", "restore_deleted_record"]) {
    it(`${name} requires Admin/HR and only the six app tables`, () => {
      expect(fn(name).definition).toContain("auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))");
      expect(fn(name).definition).toContain("ARRAY['employees','documents','leave_requests','contracts','attendance','candidates']");
      expect(fn(name).definition).toContain("UPDATE public.%I");
    });
  }
  it("points require Admin/HR or a verified service role, not null identity alone", () => {
    expect(fn("award_points").definition).toContain("COALESCE(auth.role(),'') <> 'service_role'");
    expect(fn("award_points").definition).toContain("NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))");
    expect(fn("award_points").anon).toBe(false);
  });
  it("private automatic point awards cannot be invoked by employees or anonymous users", () => {
    expect(fn("award_points_internal")).toMatchObject({ authenticated: false, anon: false, service: true });
    for (const suffix of ["goal_completion", "onboarding_completion", "performance_review", "recognition", "task_completion", "training_completion"]) {
      expect(fn(`gamify_${suffix}`).definition).toContain("public.award_points_internal(");
    }
  });
  it("email lookup binds the target to self unless Admin/HR", () => {
    expect(fn("get_user_email_by_id").definition).toContain("target_user_id IS DISTINCT FROM auth.uid()");
    expect(fn("get_user_email_by_id").definition).toContain("public.has_role(auth.uid(),'hr_manager')");
  });
  it("cache writes are service-only", () => {
    expect(fn("set_ai_cache")).toMatchObject({ authenticated: false, anon: false, service: true });
  });
  it("login recording cannot accept another identity or null identity", () => {
    expect(fn("log_login_with_anomaly_check").definition).toContain("auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid()");
  });
  it("signup linking requires confirmed email and cannot overwrite a user_id", () => {
    expect(fn("handle_new_employee_signup").definition).toContain("IF NEW.email_confirmed_at IS NULL THEN RETURN NEW");
    expect(fn("handle_new_employee_signup").definition).toContain("WHERE public.employees.user_id IS NULL");
  });
  it("employee fallback requires both unassigned ownership and confirmed email", () => {
    expect(fn("get_current_employee_id").definition).toContain("e.user_id IS NULL");
    expect(fn("get_current_employee_id").definition).toContain("u.email_confirmed_at IS NOT NULL");
  });
});