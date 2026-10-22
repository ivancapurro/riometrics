-- Run as rio_ingest_gh. Valid boundary rows are rolled back.
BEGIN;

DO $$
BEGIN
  INSERT INTO readings (source, station_id, observed_at, level_m, fetched_at)
  VALUES ('INA', 18, timestamptz '2026-08-01 12:00:00+00', -2.01, timestamptz '2026-08-01 12:00:00+00');
  RAISE EXCEPTION 'accepted level_m -2.01';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

DO $$
BEGIN
  INSERT INTO readings (source, station_id, observed_at, level_m, fetched_at)
  VALUES ('INA', 18, timestamptz '2026-08-02 12:00:00+00', 15.01, timestamptz '2026-08-02 12:00:00+00');
  RAISE EXCEPTION 'accepted level_m 15.01';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

DO $$
BEGIN
  INSERT INTO readings (source, station_id, observed_at, level_m, fetched_at)
  VALUES (
    'INA',
    18,
    timestamptz '2026-08-03 13:00:01+00',
    1.00,
    timestamptz '2026-08-03 12:00:00+00'
  );
  RAISE EXCEPTION 'accepted observed_at more than 1 hour after fetched_at';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

INSERT INTO readings (source, station_id, observed_at, level_m, fetched_at)
VALUES
  ('INA', 18, timestamptz '2026-08-04 12:00:00+00', -2.00, timestamptz '2026-08-04 12:00:00+00'),
  ('INA', 18, timestamptz '2026-08-05 12:00:00+00', 15.00, timestamptz '2026-08-05 12:00:00+00'),
  ('INA', 18, timestamptz '2026-08-06 13:00:00+00', 1.00, timestamptz '2026-08-06 12:00:00+00');

ROLLBACK;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM readings
    WHERE observed_at IN (
      timestamptz '2026-08-04 12:00:00+00',
      timestamptz '2026-08-05 12:00:00+00',
      timestamptz '2026-08-06 13:00:00+00'
    )
  ) THEN
    RAISE EXCEPTION 'boundary rows survived the check rollback';
  END IF;
END
$$;
