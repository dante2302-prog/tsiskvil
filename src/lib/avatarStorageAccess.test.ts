import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Opt-in deployed-policy regression tests; no files or records are changed.
describe.skipIf(process.env.RUN_AVATAR_POLICY_TESTS !== "1")("live avatar storage access", () => {
  const result = JSON.parse(execFileSync("lovable", ["supabase", "query", "--json",
    "select policyname,cmd,roles::text as roles,permissive,qual,with_check from pg_policies where schemaname='storage' and tablename='objects' and (qual ilike '%avatars%' or with_check ilike '%avatars%') order by policyname",
  ], { encoding: "utf8" })) as { rows: Array<{ policyname: string; cmd: string; roles: string; permissive: string; qual: string | null; with_check: string | null }> };
  const policies = result.rows;
  const folder = "((bucket_id = 'documents'::text) AND ((storage.foldername(name))[1] = 'avatars'::text))";

  it("replaces both public reads with authenticated-only avatar reads", () => {
    expect(policies.filter((p) => p.cmd === "SELECT")).toEqual([{
      policyname: "Authenticated can view avatars", cmd: "SELECT", roles: "{authenticated}",
      permissive: "PERMISSIVE", qual: folder, with_check: null,
    }]);
  });

  it("allows authenticated uploads in documents/avatars while retaining the photo permission guard", () => {
    expect(policies.find((p) => p.policyname === "Authenticated users can upload avatars")).toEqual({
      policyname: "Authenticated users can upload avatars", cmd: "INSERT", roles: "{authenticated}",
      permissive: "PERMISSIVE", qual: null, with_check: folder,
    });
    expect(policies.find((p) => p.policyname === "Avatar writes require photo permission")).toEqual({
      policyname: "Avatar writes require photo permission", cmd: "INSERT", roles: "{authenticated}",
      permissive: "RESTRICTIVE", qual: null,
      with_check: "((NOT ((bucket_id = 'documents'::text) AND ((storage.foldername(name))[1] = 'avatars'::text))) OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR can_manage_employee_photo(avatar_path_employee_id(name)))",
    });
  });

  for (const cmd of ["UPDATE", "DELETE"]) {
    it(`${cmd} permits only the uploader, admin or HR`, () => {
      expect(policies.filter((p) => p.cmd === cmd)).toEqual([{
        policyname: `Authenticated users can ${cmd === "UPDATE" ? "update" : "delete"} avatars`,
        cmd, roles: "{authenticated}", permissive: "PERMISSIVE", with_check: null,
        qual: "((bucket_id = 'documents'::text) AND ((storage.foldername(name))[1] = 'avatars'::text) AND ((owner_id = ( SELECT (auth.uid())::text AS uid)) OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)))",
      }]);
    });
  }
});