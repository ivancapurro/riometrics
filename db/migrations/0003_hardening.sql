-- Hardening after 0002. Paste as the owner after 0001 and 0002.
-- No psql meta-commands. Re-running is safe. The whole file can run in one
-- transaction. Do not edit 0001 or 0002; later changes belong in a new file.
--
-- The ingestor writes one finished ingest_runs row. finished_at and ok are
-- required, and this file refuses to continue while any row is still missing
-- either value.

DO $$
DECLARE
  database_name text := current_database();
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', database_name);
  EXECUTE format(
    'GRANT CONNECT ON DATABASE %I TO rio_ingest, rio_read',
    database_name
  );
END
$$;

-- Identity inserts run as the table owner, so rio_ingest does not need USAGE.
-- Explicit nextval() stays denied.
DO $$
DECLARE
  ingest_sequence text := pg_get_serial_sequence('ingest_runs', 'id');
  rejected_sequence text := pg_get_serial_sequence('rejected_readings', 'id');
BEGIN
  IF ingest_sequence IS NULL OR rejected_sequence IS NULL THEN
    RAISE EXCEPTION 'identity sequence missing for ingest_runs.id or rejected_readings.id';
  END IF;

  EXECUTE format(
    'REVOKE USAGE ON SEQUENCE %s, %s FROM rio_ingest',
    ingest_sequence::regclass,
    rejected_sequence::regclass
  );
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM ingest_runs
    WHERE finished_at IS NULL OR ok IS NULL
  ) THEN
    RAISE EXCEPTION 'ingest_runs still has rows without finished_at and ok';
  END IF;
END
$$;

ALTER TABLE ingest_runs
  ALTER COLUMN finished_at SET NOT NULL,
  ALTER COLUMN ok SET NOT NULL;

ALTER TABLE rejected_readings
  ALTER COLUMN station_id DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'ingest_runs_finished_at_after_started'
      AND conrelid = 'ingest_runs'::regclass
  ) THEN
    ALTER TABLE ingest_runs
      ADD CONSTRAINT ingest_runs_finished_at_after_started
      CHECK (finished_at >= started_at);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'ingest_runs_points_nonnegative'
      AND conrelid = 'ingest_runs'::regclass
  ) THEN
    ALTER TABLE ingest_runs
      ADD CONSTRAINT ingest_runs_points_nonnegative
      CHECK (
        points_inserted >= 0
        AND points_updated >= 0
        AND points_rejected >= 0
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'rejected_readings_reason_length'
      AND conrelid = 'rejected_readings'::regclass
  ) THEN
    ALTER TABLE rejected_readings
      ADD CONSTRAINT rejected_readings_reason_length
      CHECK (length(reason) <= 500);
  END IF;
END
$$;
