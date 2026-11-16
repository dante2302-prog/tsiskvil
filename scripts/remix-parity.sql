-- READ ONLY. Run on each instance; compare results, not tenant records.
-- Counts are a first pass only. Fingerprints, privileges and enabled state must match too.
SELECT 'public_tables' AS object_kind, count(*) AS object_count
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p')
UNION ALL SELECT 'public_storage_policies', count(*) FROM pg_policies WHERE schemaname IN ('public','storage')
UNION ALL SELECT 'application_triggers', count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid
JOIN pg_namespace fn ON fn.oid=p.pronamespace
WHERE NOT t.tgisinternal AND (n.nspname='public' OR fn.nspname='public')
UNION ALL SELECT 'public_functions', count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prokind='f'
UNION ALL SELECT 'public_views', count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('v','m')
UNION ALL SELECT 'storage_buckets', count(*) FROM storage.buckets
ORDER BY object_kind;

SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced,
 (SELECT md5(string_agg(jsonb_build_array(a.attname, format_type(a.atttypid,a.atttypmod),
 a.attnotnull, pg_get_expr(d.adbin,d.adrelid))::text, '|' ORDER BY a.attnum))
 FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
 WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped) AS columns_hash
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('r','p') ORDER BY c.relname;

SELECT schemaname, tablename, policyname, permissive, roles, cmd,
 md5(coalesce(qual,'') || '|' || coalesce(with_check,'')) AS predicate_hash
FROM pg_policies WHERE schemaname IN ('public','storage') ORDER BY 1,2,3;

SELECT n.nspname AS schema_name, c.relname AS table_name, t.tgname AS trigger_name,
 t.tgenabled AS enabled, pn.nspname || '.' || p.proname AS function_name,
 md5(pg_get_triggerdef(t.oid)) AS definition_hash
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
JOIN pg_proc p ON p.oid=t.tgfoid JOIN pg_namespace pn ON pn.oid=p.pronamespace
WHERE NOT t.tgisinternal AND (n.nspname='public' OR pn.nspname='public') ORDER BY 1,2,3;

SELECT p.proname AS function_name, pg_get_function_identity_arguments(p.oid) AS arguments,
 p.prosecdef AS security_definer, p.proconfig AS configuration, md5(pg_get_functiondef(p.oid)) AS definition_hash,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 has_function_privilege('service_role',p.oid,'EXECUTE') AS service_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prokind='f' ORDER BY 1,2;

SELECT c.relname AS table_name, r.role_name, p.privilege,
 has_table_privilege(r.role_name,c.oid,p.privilege) AS allowed
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
CROSS JOIN unnest(ARRAY['anon','authenticated','service_role']) AS r(role_name)
CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) AS p(privilege)
WHERE n.nspname='public' AND c.relkind IN ('r','p') ORDER BY 1,2,3;

SELECT c.relname AS table_name, con.conname AS constraint_name, con.convalidated AS validated,
 md5(pg_get_constraintdef(con.oid)) AS definition_hash
FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' ORDER BY 1,2;

SELECT tablename, indexname, md5(indexdef) AS definition_hash FROM pg_indexes
WHERE schemaname='public' ORDER BY 1,2;

SELECT c.relname AS view_name, c.reloptions AS options, md5(pg_get_viewdef(c.oid)) AS definition_hash,
 has_table_privilege('anon',c.oid,'SELECT') AS anon_select,
 has_table_privilege('authenticated',c.oid,'SELECT') AS authenticated_select
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relkind IN ('v','m') ORDER BY 1;

-- Bucket definitions only: never list objects, signed URLs, owners or file names.
SELECT id, name, public, file_size_limit, allowed_mime_types FROM storage.buckets ORDER BY id;

-- Expected: zero rows. has_any_admin() is the existing reviewed public boolean-only exception.
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS arguments
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prokind='f' AND p.prosecdef
AND has_function_privilege('anon',p.oid,'EXECUTE')
AND NOT (p.proname='has_any_admin' AND pg_get_function_identity_arguments(p.oid)='') ORDER BY 1,2;
