-- Login role for the rio_ingest group role created in 0002_roles.sql.
-- Run with psql as the database owner AFTER 0001, 0002, 0003, and 0004.
-- Do not paste this file into the Neon SQL editor: its history may keep
-- anything typed there, including the password.
-- No psql meta-commands. Do not commit a real password.
-- Create this login only by running this SQL. Neon Console, CLI, and API
-- roles join neon_superuser.
--
-- Replace only the assignment below with a password from `openssl rand -hex 32`
-- or the PowerShell 5.1 one-liner in db/README.md. Leave the guard's split
-- literal alone: it still spells the placeholder after a global replace of
-- the full token.
-- Re-running sets LOGIN PASSWORD only.
-- It does not change SUPERUSER, CREATEDB, or CREATEROLE, so a non-superuser
-- owner can rotate the password.
-- A psql :'password' variant is documented in db/README.md.

DO $$
DECLARE
  pwd_gh text := 'REPLACE_WITH_GENERATED_PASSWORD';
BEGIN
  IF pwd_gh = 'REPLACE_WITH_' || 'GENERATED_PASSWORD' THEN
    RAISE EXCEPTION 'refusing to create login roles: replace the password placeholder before running this script';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rio_ingest_gh') THEN
    EXECUTE format(
      'CREATE ROLE rio_ingest_gh LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L IN ROLE rio_ingest',
      pwd_gh
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE rio_ingest_gh WITH LOGIN PASSWORD %L',
      pwd_gh
    );
  END IF;

  GRANT rio_ingest TO rio_ingest_gh WITH INHERIT TRUE;
END
$$;
