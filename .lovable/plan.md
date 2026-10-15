# Fix: "Edge Function returned a non-2xx status code" when adding an employee

## What is happening
The screenshot is from the live site (test.talentos.ge). The form there still shows "ნაგულისხმევი: 1111", so it is the old version: the fix made earlier today exists only in the preview and has not been published. Server logs at 07:29-07:30 confirm the same cause: the password `1111` is rejected as too weak, so the employee is not created.

## Fix
1. **Server makes its own strong password.** If the form sends an empty or weak password (shorter than 8 characters, or without both letters and digits), the registration step on the server replaces it with a strong 12-character temporary password instead of failing. This fixes adding employees right away, even from an older copy of the page still open in someone's browser.
2. **Form shows the real password.** After a successful registration, the form shows the password returned by the server (not the one it sent), so HR always sees the correct temporary password. The SMS to the employee already uses the server's password.
3. **Clear error text.** If registration still fails, the toast shows the Georgian reason from the server instead of "Edge Function returned a non-2xx status code".
4. **Publish.** After you approve, publish the site so test.talentos.ge gets the new form. Until then, the server fix alone already stops the error.

## Verify
- Server test: call registration with password `1111` and check it would generate a strong one (test that does not create a real account).
- Existing password tests stay green.

## Technical details
- `supabase/functions/register-employee/index.ts`: before `auth.admin.createUser`, `if (!isStrong(password)) password = generateTempPassword()` using `crypto.getRandomValues`; response already returns `password`. Add `register-employee/password_test.ts` (Deno) for the helper.
- `src/contexts/AuthContext.tsx` `registerEmployee`: return `data?.password ?? defaultPassword`.
- `src/pages/Employees.tsx` catch block: show `error.message` string only, never raw JSON.
