-- Run as rio_ingest_gh after the upsert has stored a readings row.

INSERT INTO ingest_runs (source, started_at, finished_at, ok)
VALUES (
  'INA',
  timestamptz '2026-10-22 16:05:00+00',
  timestamptz '2026-10-22 16:05:01+00',
  true
);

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

DO $$
BEGIN
  UPDATE readings SET source = source WHERE source = 'INA';
  RAISE EXCEPTION 'UPDATE of source was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  UPDATE readings SET station_id = station_id WHERE source = 'INA';
  RAISE EXCEPTION 'UPDATE of station_id was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  UPDATE ingest_runs SET ok = ok;
  RAISE EXCEPTION 'UPDATE on ingest_runs was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  UPDATE rejected_readings SET reason = reason;
  RAISE EXCEPTION 'UPDATE on rejected_readings was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  DELETE FROM rejected_readings;
  RAISE EXCEPTION 'DELETE on rejected_readings was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  CREATE TEMP TABLE rio_ingest_should_not_create_temp (id integer);
  RAISE EXCEPTION 'CREATE TEMP TABLE was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
BEGIN
  SET ROLE rio_read;
  RAISE EXCEPTION 'SET ROLE rio_read was allowed';
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
DECLARE
  seq regclass := pg_get_serial_sequence('ingest_runs', 'id')::regclass;
BEGIN
  PERFORM nextval(seq);
  RAISE EXCEPTION 'nextval on % was allowed', seq;
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;

DO $$
DECLARE
  seq regclass := pg_get_serial_sequence('rejected_readings', 'id')::regclass;
BEGIN
  PERFORM nextval(seq);
  RAISE EXCEPTION 'nextval on % was allowed', seq;
EXCEPTION
  WHEN insufficient_privilege THEN
    NULL;
END
$$;
