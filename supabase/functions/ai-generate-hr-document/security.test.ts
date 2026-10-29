import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { AuthError, type Caller } from "../_shared/authz.ts";
import { DocumentRequest, requireDocumentRole } from "./security.ts";

function caller(roles: string[]): Caller {
  return { userId: "00000000-0000-0000-0000-000000000001", roles, isService: false, userClient: null };
}

for (const role of ["admin", "hr_manager"]) {
  Deno.test(`document generation: ${role} is authorized`, () => {
    assertEquals(requireDocumentRole(caller([role])), undefined);
  });
}
for (const role of ["employee", "department_manager", "recruiter"]) {
  Deno.test(`document generation: ${role} is forbidden`, () => {
    const error = assertThrows(() => requireDocumentRole(caller([role])), AuthError);
    assertEquals(error.status, 403);
  });
}
Deno.test("document generation: multiple roles retain HR access", () => {
  assertEquals(requireDocumentRole(caller(["employee", "hr_manager"])), undefined);
});
Deno.test("document generation: trusted-service bypass is not allowed", () => {
  const error = assertThrows(() => requireDocumentRole({ ...caller(["admin"]), userId: null, isService: true }), AuthError);
  assertEquals(error.status, 401);
});
Deno.test("document generation: missing identity is rejected", () => {
  const error = assertThrows(() => requireDocumentRole({ ...caller(["admin"]), userId: null }), AuthError);
  assertEquals(error.status, 401);
});
Deno.test("document generation: normal form answers are accepted", () => {
  assertEquals(DocumentRequest.safeParse({ templateCode: "employment_contract", answers: { name: "Test", amount: 100, enabled: true } }).success, true);
});
Deno.test("document generation: body roles and actor IDs are rejected", () => {
  assertEquals(DocumentRequest.safeParse({ templateCode: "employment_contract", answers: {}, role: "admin", userId: "forged" }).success, false);
});
Deno.test("document generation: malformed answers are rejected", () => {
  assertEquals(DocumentRequest.safeParse({ templateCode: "employment_contract", answers: { name: { role: "admin" } } }).success, false);
});