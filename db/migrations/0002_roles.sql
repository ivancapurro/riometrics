-- Group roles for ingest and read. Paste after 0001 as the database owner.
-- No psql meta-commands. Re-running is safe: roles are created only when
-- missing, and GRANT / REVOKE can be repeated. The whole file can run in
-- one transaction.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rio_ingest') THEN
    CREATE ROLE rio_ingest NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rio_read') THEN
    CREATE ROLE rio_read NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;

-- rio_ingest writes readings and appends run/reject rows. No DELETE, TRUNCATE, or DDL.
-- UPDATE is limited to the columns the upsert changes.
-- Identity inserts need USAGE on the sequences owned by those id columns.
GRANT USAGE ON SCHEMA public TO rio_ingest;
GRANT SELECT, INSERT ON readings TO rio_ingest;
GRANT UPDATE (level_m, fetched_at) ON readings TO rio_ingest;
GRANT INSERT ON ingest_runs, rejected_readings TO rio_ingest;
GRANT USAGE ON SEQUENCE ingest_runs_id_seq, rejected_readings_id_seq TO rio_ingest;

-- rio_read can query stored levels and ingest history, nothing else.
-- USAGE on the schema is required to use those SELECT grants if PUBLIC
-- loses its default usage on public.
GRANT USAGE ON SCHEMA public TO rio_read;
GRANT SELECT ON readings, ingest_runs TO rio_read;
