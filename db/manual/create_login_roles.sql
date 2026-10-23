-- Login role for the rio_ingest group role created in 0002_roles.sql.
-- Run with psql as the database owner AFTER 0001, 0002, 0003, 0004, and 0005.
-- Do not paste this file into the Neon SQL editor: its history may keep
-- anything typed there, including the password.
-- No psql meta-commands. Do not commit a real password.
-- Create this login only by running this SQL. Neon Console, CLI, and API
-- roles join neon_superuser.
--
-- Requires Postgres 16 or newer. The membership check reads inherit_option.
-- Neon runs Postgres 17.
-- Replace only the assignment below with a password from `openssl rand -hex 32`
-- or the PowerShell 5.1 one-liner in db/README.md. Leave the guard's split
-- literal alone: it still spells the placeholder after a global replace of
-- the full token.
-- Re-running sets LOGIN PASSWORD, CONNECTION LIMIT 10, and statement_timeout.
-- It does not change SUPERUSER, CREATEDB, CREATEROLE, REPLICATION, or
-- BYPASSRLS, so a non-superuser owner can rotate the password.
-- After that, the script raises if rio_ingest_gh has rolsuper, rolcreatedb,
-- rolcreaterole, rolreplication, or rolbypassrls, or if its memberships
-- have drifted. db/README.md points at this script for the create.

DO $$
DECLARE
  pwd_gh text := 'REPLACE_WITH_GENERATED_PASSWORD';
BEGIN
  IF pwd_gh = 'REPLACE_WITH_' || 'GENERATED_PASSWORD' THEN
    RAISE EXCEPTION 'refusing to create login roles: replace the password placeholder before running this script';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rio_ingest_gh') THEN
    EXECUTE format(
      'CREATE ROLE rio_ingest_gh LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 10 PASSWORD %L IN ROLE rio_ingest',
      pwd_gh
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE rio_ingest_gh WITH LOGIN PASSWORD %L',
      pwd_gh
    );
  END IF;

  ALTER ROLE rio_ingest_gh CONNECTION LIMIT 10;
  ALTER ROLE rio_ingest_gh SET statement_timeout = '30s';

  IF EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = 'rio_ingest_gh'
      AND (
        rolsuper
        OR rolcreatedb
        OR rolcreaterole
        OR rolreplication
        OR rolbypassrls
      )
  ) THEN
    RAISE EXCEPTION
      'rio_ingest_gh has drifted attributes (rolsuper, rolcreatedb, rolcreaterole, rolreplication, or rolbypassrls)';
  END IF;

  IF (
    (SELECT count(DISTINCT roleid)
     FROM pg_auth_members
     WHERE member = 'rio_ingest_gh'::regrole) <> 1
    OR NOT EXISTS (
      SELECT 1
      FROM pg_auth_members
      WHERE member = 'rio_ingest_gh'::regrole
        AND roleid = 'rio_ingest'::regrole
        AND inherit_option
        AND NOT admin_option
    )
    OR EXISTS (
      SELECT 1
      FROM pg_auth_members
      WHERE member = 'rio_ingest_gh'::regrole
        AND admin_option
    )
  ) THEN
    RAISE EXCEPTION 'rio_ingest_gh has drifted memberships';
  END IF;

  GRANT rio_ingest TO rio_ingest_gh WITH INHERIT TRUE;
END
$$;
