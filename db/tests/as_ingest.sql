-- Run as rio_ingest_gh after the upsert has stored a readings row.

INSERT INTO ingest_runs (source, started_at)
VALUES ('INA', timestamptz '2026-10-22 16:05:00+00');

INSERT INTO rejected_readings (source, station_id, raw, reason, fetched_at)
VALUES (
  'INA',
  18,
  '{"timestart":"not-a-date"}',
  'bad-timestart',
  timestamptz '2026-10-22 16:05:00+00'
);

DO $$
BEGIN
  DELETE FROM readings;
  RAISE EXCEPTION 'DELETE on readings was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  UPDATE readings
  SET observed_at = observed_at
  WHERE source = 'INA';
  RAISE EXCEPTION 'UPDATE of observed_at was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  CREATE TABLE rio_ingest_should_not_create (id integer);
  RAISE EXCEPTION 'CREATE TABLE was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  DELETE FROM ingest_runs;
  RAISE EXCEPTION 'DELETE on ingest_runs was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  TRUNCATE ingest_runs;
  RAISE EXCEPTION 'TRUNCATE on ingest_runs was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;
