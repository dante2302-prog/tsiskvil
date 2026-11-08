# Avatar storage access — 2026-11-08

Only the requested avatar policies changed in `drizzle/migrations/0036_avatars_authenticated_read_owner_mutations.sql`. Both historical `Authenticated users can…` and live `Authorized users can…` aliases were dropped. All other policies, the private bucket, existing files, upload pages and `set_employee_avatar` remain unchanged.

## Before: live pg_policies

| policyname | cmd | roles | qual | with_check |
|---|---|---|---|---|
| Public can view avatars | SELECT | {public} | F | NULL |
| Avatar images are publicly accessible | SELECT | {public} | F | NULL |
| Authorized users can upload avatars | INSERT | {authenticated} | NULL | F AND P |
| Authorized users can update avatars | UPDATE | {authenticated} | F AND P | NULL |
| Authorized users can delete avatars | DELETE | {authenticated} | F AND P | NULL |
| Avatar writes require photo permission | INSERT | {authenticated} | NULL | NOT F OR P |

## After: live pg_policies

| policyname | cmd | roles | qual | with_check |
|---|---|---|---|---|
| Authenticated can view avatars | SELECT | {authenticated} | F | NULL |
| Authenticated users can upload avatars | INSERT | {authenticated} | NULL | F |
| Authenticated users can update avatars | UPDATE | {authenticated} | F AND O | NULL |
| Authenticated users can delete avatars | DELETE | {authenticated} | F AND O | NULL |
| Avatar writes require photo permission | INSERT | {authenticated} | NULL | NOT F OR P |

Exact predicate definitions (abbreviated in the tables only for readability):

```sql
-- F
bucket_id = 'documents' AND (storage.foldername(name))[1] = 'avatars'
-- P
has_role(auth.uid(), 'admin'::app_role)
OR has_role(auth.uid(), 'hr_manager'::app_role)
OR can_manage_employee_photo(avatar_path_employee_id(name))
-- O
owner_id = (SELECT auth.uid()::text)
OR has_role(auth.uid(), 'admin'::app_role)
OR has_role(auth.uid(), 'hr_manager'::app_role)
```

The retained INSERT guard is RESTRICTIVE; all other listed policies are PERMISSIVE. Therefore uploading still requires existing photo permission even though the new permissive INSERT predicate is folder-only. UPDATE has no explicit `with_check`, so PostgreSQL applies its USING predicate to the new row too.

## Live acceptance results

- Real employee upload: 200; authenticated file read: 200.
- Anonymous authenticated-object and public-object endpoints: 400, denied.
- Employee-generated signed URL: 200 without a session, as intended. Signed URLs are bearer capabilities; existing unexpired links are not revoked by this migration.
- Admin uploaded a temporary avatar under the SAME employee path: employee update returned 400, and employee deletion did not remove it. This verifies uploader ownership rather than merely filename ownership.
- Employee own update and own delete succeeded; deletion response confirmed the removed object.
- Admin update/delete on employee-uploaded path succeeded. Admin mutation can change object ownership; employee deletion was tested before the admin overwrite.
- Employee-list page: two existing signed images, both fetched successfully (200), screenshot visually checked. Dashboard/chat opened but had no signed images to exercise.
- Real employee UI upload could not be exercised because its mandatory password-change dialog remains active. No password, profile setting or role was changed.
- HR mutation is covered by the deployed-policy regression assertion, but no HR session was used for live writes.
- All temporary storage objects removed; post-test database count of new avatar objects is zero. No avatar links were changed.
- Four opt-in integration tests passed: `RUN_AVATAR_POLICY_TESTS=1 npx vitest run src/lib/avatarStorageAccess.test.ts`.
- Automatic preview build: OK.

No complete employee UI or HR end-to-end claim is made.