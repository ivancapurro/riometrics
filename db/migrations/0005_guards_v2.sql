-- Guards after 0004. Paste as the owner after 0001, 0002, 0003, and 0004.
-- No psql meta-commands. Re-running is safe. The whole file can run in one
-- transaction. This file only checks state. It does not change schema or
-- privileges.
--
-- current_user must be able to act as the database owner. pg_has_role passes
-- pg_database.datdba for current_database() as an OID, with USAGE, so a
-- membership recorded INHERIT FALSE does not pass. There is no owner-name
-- null branch: the owner OID is read into owner_oid.
--
-- A NULL datacl means default privileges, which give PUBLIC CONNECT and
-- TEMP. PUBLIC, grantee 0, must not appear in
-- aclexplode(coalesce(datacl, acldefault('d', datdba))) for this database.

DO $$
DECLARE
  owner_oid oid;
BEGIN
  SELECT database.datdba
  INTO owner_oid
  FROM pg_database AS database
  WHERE database.datname = current_database();

  IF NOT pg_has_role(current_user, owner_oid, 'USAGE') THEN
    RAISE EXCEPTION 'current_user % cannot act as the database owner % (needs a membership with INHERIT TRUE)',
      current_user, pg_get_userbyid(owner_oid);
  END IF;
END
$$;

DO $$
DECLARE
  database_acl_kind constant "char" := 'd';
  public_grantee constant oid := 0;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_database AS database
    CROSS JOIN LATERAL aclexplode(
      coalesce(database.datacl, acldefault(database_acl_kind, database.datdba))
    ) AS priv
    WHERE database.datname = current_database()
      AND priv.grantee = public_grantee
  ) THEN
    RAISE EXCEPTION 'PUBLIC still has privileges on database %', current_database();
  END IF;
END
$$;
