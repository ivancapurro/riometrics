-- Run as rio_read_ci, the CI-only LOGIN member of rio_read.
-- That login is created in db/tests/check.sh and is not a database role to keep.

DO $$
DECLARE
  readings_count integer;
  runs_count integer;
BEGIN
  SELECT count(*) INTO readings_count FROM readings;
  SELECT count(*) INTO runs_count FROM ingest_runs;
  IF readings_count < 1 OR runs_count < 1 THEN
    RAISE EXCEPTION 'rio_read SELECT could not see readings=% ingest_runs=%',
      readings_count, runs_count;
  END IF;
END
$$;

DO $$
BEGIN
  INSERT INTO readings (source, station_id, observed_at, level_m, fetched_at)
  VALUES (
    'INA',
    18,
    timestamptz '2026-12-01 00:00:00+00',
    1.00,
    timestamptz '2026-12-01 00:00:00+00'
  );
  RAISE EXCEPTION 'INSERT as rio_read was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  PERFORM 1 FROM rejected_readings;
  RAISE EXCEPTION 'SELECT on rejected_readings was allowed for rio_read';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  UPDATE ingest_runs SET ok = ok;
  RAISE EXCEPTION 'UPDATE on ingest_runs was allowed for rio_read';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  DELETE FROM ingest_runs;
  RAISE EXCEPTION 'DELETE on ingest_runs was allowed for rio_read';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  TRUNCATE ingest_runs;
  RAISE EXCEPTION 'TRUNCATE on ingest_runs was allowed for rio_read';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  INSERT INTO ingest_runs (source, started_at, finished_at, ok)
  VALUES (
    'INA',
    timestamptz '2026-12-02 00:00:00+00',
    timestamptz '2026-12-02 00:00:00+00',
    true
  );
  RAISE EXCEPTION 'INSERT on ingest_runs was allowed for rio_read';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;
