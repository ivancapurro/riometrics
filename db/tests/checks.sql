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

DO $$
BEGIN
  INSERT INTO ingest_runs (source, started_at, finished_at, ok)
  VALUES (
    'INA',
    timestamptz '2026-09-01 12:00:00+00',
    timestamptz '2026-09-01 11:59:59+00',
    true
  );
  RAISE EXCEPTION 'accepted finished_at before started_at';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

DO $$
BEGIN
  INSERT INTO ingest_runs (source, started_at, finished_at, ok, points_inserted)
  VALUES (
    'INA',
    timestamptz '2026-09-02 12:00:00+00',
    timestamptz '2026-09-02 12:00:00+00',
    false,
    -1
  );
  RAISE EXCEPTION 'accepted negative points_inserted';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

DO $$
BEGIN
  INSERT INTO ingest_runs (source, started_at, finished_at, ok, points_updated)
  VALUES (
    'INA',
    timestamptz '2026-09-03 12:00:00+00',
    timestamptz '2026-09-03 12:00:00+00',
    false,
    -1
  );
  RAISE EXCEPTION 'accepted negative points_updated';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

DO $$
BEGIN
  INSERT INTO ingest_runs (source, started_at, finished_at, ok, points_rejected)
  VALUES (
    'INA',
    timestamptz '2026-09-04 12:00:00+00',
    timestamptz '2026-09-04 12:00:00+00',
    false,
    -1
  );
  RAISE EXCEPTION 'accepted negative points_rejected';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

DO $$
BEGIN
  INSERT INTO rejected_readings (source, station_id, raw, reason, fetched_at)
  VALUES (
    'INA',
    18,
    '{}',
    repeat('r', 501),
    timestamptz '2026-09-05 12:00:00+00'
  );
  RAISE EXCEPTION 'accepted reason longer than 500 characters';
EXCEPTION
  WHEN check_violation THEN
    NULL;
END
$$;

INSERT INTO rejected_readings (source, station_id, raw, reason, fetched_at)
VALUES (
  'INA',
  NULL,
  '{}',
  'missing-station',
  timestamptz '2026-09-06 12:00:00+00'
);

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
