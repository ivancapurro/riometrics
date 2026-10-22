-- Guards after 0003. Paste as the owner after 0001, 0002, and 0003.
-- No psql meta-commands. Re-running is safe. The whole file can run in one
-- transaction. This file only checks state. It does not change schema or
-- privileges.
--
-- current_user must be a member of the database owner, pg_database.datdba
-- for current_database(). PUBLIC, grantee 0, must not appear in
-- aclexplode(datacl) for this database.

DO $$
DECLARE
  owner_name name;
BEGIN
  SELECT pg_get_userbyid(datdba)
  INTO owner_name
  FROM pg_database
  WHERE datname = current_database();

  IF owner_name IS NULL OR NOT pg_has_role(current_user, owner_name, 'MEMBER') THEN
    RAISE EXCEPTION 'current_user % is not a member of the database owner %',
      current_user, owner_name;
  END IF;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_database AS database
    CROSS JOIN LATERAL aclexplode(database.datacl) AS priv
    WHERE database.datname = current_database()
      AND priv.grantee = 0
  ) THEN
    RAISE EXCEPTION 'PUBLIC still has privileges on database %', current_database();
  END IF;
END
$$;
