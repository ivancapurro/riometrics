-- Stable catalog text used to prove a second migration apply changes nothing.

SELECT 'column', table_name, column_name, data_type, is_nullable, column_default,
       numeric_precision::text, numeric_scale::text
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

SELECT 'constraint', conrelid::regclass::text, conname, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
ORDER BY 2, 3;

SELECT 'role', rolname, rolcanlogin::text, rolinherit::text, rolsuper::text,
       rolcreatedb::text, rolcreaterole::text, rolreplication::text, rolbypassrls::text
FROM pg_roles
WHERE rolname IN ('rio_ingest', 'rio_read', 'rio_ingest_gh')
ORDER BY rolname;

SELECT 'schema_acl', COALESCE(r.rolname, 'PUBLIC'), priv.privilege_type, priv.is_grantable::text
FROM pg_namespace AS namespace
CROSS JOIN LATERAL aclexplode(namespace.nspacl) AS priv
LEFT JOIN pg_roles AS r ON r.oid = priv.grantee
WHERE namespace.nspname = 'public'
ORDER BY 2, 3, 4;

SELECT 'relation_acl', class.relname, COALESCE(r.rolname, 'PUBLIC'), priv.privilege_type,
       priv.is_grantable::text
FROM pg_class AS class
JOIN pg_namespace AS namespace ON namespace.oid = class.relnamespace
CROSS JOIN LATERAL aclexplode(COALESCE(class.relacl, acldefault(class.relkind, class.relowner))) AS priv
LEFT JOIN pg_roles AS r ON r.oid = priv.grantee
WHERE namespace.nspname = 'public'
  AND class.relkind IN ('r', 'S')
  AND COALESCE(r.rolname, 'PUBLIC') IN ('rio_ingest', 'rio_read', 'PUBLIC')
ORDER BY 2, 3, 4, 5;

SELECT 'column_acl', class.relname, attribute.attname, COALESCE(r.rolname, 'PUBLIC'),
       priv.privilege_type
FROM pg_attribute AS attribute
JOIN pg_class AS class ON class.oid = attribute.attrelid
JOIN pg_namespace AS namespace ON namespace.oid = class.relnamespace
CROSS JOIN LATERAL aclexplode(attribute.attacl) AS priv
LEFT JOIN pg_roles AS r ON r.oid = priv.grantee
WHERE namespace.nspname = 'public'
  AND attribute.attacl IS NOT NULL
  AND NOT attribute.attisdropped
ORDER BY 2, 3, 4, 5;

SELECT 'auth_member', granted.rolname, member.rolname,
       auth.admin_option::text, auth.inherit_option::text, auth.set_option::text
FROM pg_auth_members AS auth
JOIN pg_roles AS granted ON granted.oid = auth.roleid
JOIN pg_roles AS member ON member.oid = auth.member
WHERE granted.rolname IN ('rio_ingest', 'rio_read')
   OR member.rolname IN ('rio_ingest', 'rio_read')
ORDER BY 2, 3, 4, 5, 6;

SELECT 'database_acl', database.datname, COALESCE(grantee.rolname, 'PUBLIC'),
       priv.privilege_type, priv.is_grantable::text
FROM pg_database AS database
CROSS JOIN LATERAL aclexplode(database.datacl) AS priv
LEFT JOIN pg_roles AS grantee ON grantee.oid = priv.grantee
WHERE database.datname = current_database()
ORDER BY 2, 3, 4, 5;
