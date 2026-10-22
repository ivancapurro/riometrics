-- Login roles for the group roles created in 0002_roles.sql.
-- Paste into the Neon SQL editor as the owner AFTER 0001 and 0002.
-- No psql meta-commands. Do not commit real passwords.
--
-- Replace only the two assignment placeholders below, each with its own
-- password from `openssl rand -base64 32 | tr -d '\n'`. Do not reuse one
-- password for both roles. Leave the guard's split literal alone: it still
-- spells the placeholder after a global replace of the full token.
-- A psql :'password' variant is documented in db/README.md.

DO $$
DECLARE
  pwd_gh text := 'REPLACE_WITH_GENERATED_PASSWORD';
  pwd_vercel text := 'REPLACE_WITH_GENERATED_PASSWORD';
BEGIN
  IF pwd_gh = 'REPLACE_WITH_' || 'GENERATED_PASSWORD'
     OR pwd_vercel = 'REPLACE_WITH_' || 'GENERATED_PASSWORD' THEN
    RAISE EXCEPTION 'refusing to create login roles: replace the password placeholder before running this script';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rio_ingest_gh') THEN
    EXECUTE format(
      'CREATE ROLE rio_ingest_gh LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L IN ROLE rio_ingest',
      pwd_gh
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE rio_ingest_gh WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L',
      pwd_gh
    );
  END IF;

  -- Privileges for rio_ingest_vercel were not specified. It is only a LOGIN
  -- member of rio_read so it can be used to test that read role. See the
  -- open question in db/README.md.
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rio_ingest_vercel') THEN
    EXECUTE format(
      'CREATE ROLE rio_ingest_vercel LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L IN ROLE rio_read',
      pwd_vercel
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE rio_ingest_vercel WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L',
      pwd_vercel
    );
  END IF;

  GRANT rio_ingest TO rio_ingest_gh WITH INHERIT TRUE;
  GRANT rio_read TO rio_ingest_vercel WITH INHERIT TRUE;
END
$$;
