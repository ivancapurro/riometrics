-- Guards after 0004. Paste as the owner after 0001, 0002, 0003, and 0004.
-- No psql meta-commands. Re-running is safe. The whole file can run in one
-- transaction. This file only checks state. It does not change schema or
-- privileges.
--
-- current_user must be able to use the database owner. pg_has_role passes
-- pg_database.datdba for current_database() as an OID, with USAGE, so a
-- membership recorded INHERIT FALSE does not pass. There is no owner-name
-- null branch: datdba is the owner OID.
--
-- A NULL datacl means default privileges, which give PUBLIC CONNECT and
-- TEMP. PUBLIC, grantee 0, must not appear in
-- aclexplode(coalesce(datacl, acldefault('d', datdba))) for this database.

DO $$
DECLARE
  datdba oid;
BEGIN
  SELECT database.datdba
  INTO datdba
  FROM pg_database AS database
  WHERE database.datname = current_database();

  IF NOT pg_has_role(current_user, datdba, 'USAGE') THEN
    RAISE EXCEPTION 'current_user % is not a member of the database owner %',
      current_user, pg_get_userbyid(datdba);
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_database AS database
    CROSS JOIN LATERAL aclexplode(coalesce(database.datacl, acldefault('d', database.datdba))) AS priv
    WHERE database.datname = current_database()
      AND priv.grantee = 0
  ) THEN
    RAISE EXCEPTION 'PUBLIC still has privileges on database %', current_database();
  END IF;
END
$$;
