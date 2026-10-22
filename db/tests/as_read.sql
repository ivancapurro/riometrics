-- Run as rio_ingest_vercel, the LOGIN member of rio_read.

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
