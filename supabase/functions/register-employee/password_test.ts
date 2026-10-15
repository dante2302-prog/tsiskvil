import { assert, assertEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { isStrongPassword, generateTempPassword } from "./index.ts";
Deno.test("1111 is weak", () => assertEquals(isStrongPassword("1111"), false));
Deno.test("generated is strong", () => { const p = generateTempPassword(); assertEquals(p.length, 12); assert(isStrongPassword(p)); });
