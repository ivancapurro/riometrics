-- Run as rio_ingest_gh after apply_upsert has been created from src/db/upsert-readings.sql.
-- inserted = returned rows with inserted true, updated = returned rows with false,
-- unchanged = input count minus returned count.

DO $$
DECLARE
  inserted_count integer;
  updated_count integer;
  returned_count integer;
  stored_fetched timestamptz;
  stored_level numeric;
BEGIN
  SELECT
    count(*) FILTER (WHERE inserted),
    count(*) FILTER (WHERE NOT inserted),
    count(*)
  INTO inserted_count, updated_count, returned_count
  FROM apply_upsert(
    ARRAY['INA'],
    ARRAY[18],
    ARRAY[timestamptz '2026-10-20 03:00:00+00'],
    ARRAY[1.50],
    ARRAY[timestamptz '2026-10-22 16:05:00+00']
  );
  IF inserted_count <> 1 OR updated_count <> 0 OR returned_count <> 1 THEN
    RAISE EXCEPTION 'insert: inserted=% updated=% returned=%',
      inserted_count, updated_count, returned_count;
  END IF;

  SELECT
    count(*) FILTER (WHERE inserted),
    count(*) FILTER (WHERE NOT inserted),
    count(*)
  INTO inserted_count, updated_count, returned_count
  FROM apply_upsert(
    ARRAY['INA'],
    ARRAY[18],
    ARRAY[timestamptz '2026-10-20 03:00:00+00'],
    ARRAY[1.5],
    ARRAY[timestamptz '2026-10-23 16:05:00+00']
  );
  IF returned_count <> 0 THEN
    RAISE EXCEPTION 'equal level_m returned % rows and would bump fetched_at', returned_count;
  END IF;

  SELECT fetched_at, level_m
  INTO stored_fetched, stored_level
  FROM readings
  WHERE source = 'INA'
    AND station_id = 18
    AND observed_at = timestamptz '2026-10-20 03:00:00+00';
  IF stored_fetched <> timestamptz '2026-10-22 16:05:00+00' OR stored_level <> 1.50 THEN
    RAISE EXCEPTION 'unchanged upsert rewrote the row: level=% fetched=%', stored_level, stored_fetched;
  END IF;

  SELECT
    count(*) FILTER (WHERE inserted),
    count(*) FILTER (WHERE NOT inserted),
    count(*)
  INTO inserted_count, updated_count, returned_count
  FROM apply_upsert(
    ARRAY['INA'],
    ARRAY[18],
    ARRAY[timestamptz '2026-10-20 03:00:00+00'],
    ARRAY[2.25],
    ARRAY[timestamptz '2026-10-24 16:05:00+00']
  );
  IF inserted_count <> 0 OR updated_count <> 1 OR returned_count <> 1 THEN
    RAISE EXCEPTION 'update: inserted=% updated=% returned=%',
      inserted_count, updated_count, returned_count;
  END IF;

  SELECT fetched_at, level_m
  INTO stored_fetched, stored_level
  FROM readings
  WHERE source = 'INA'
    AND station_id = 18
    AND observed_at = timestamptz '2026-10-20 03:00:00+00';
  IF stored_fetched <> timestamptz '2026-10-24 16:05:00+00' OR stored_level <> 2.25 THEN
    RAISE EXCEPTION 'update did not store new values: level=% fetched=%', stored_level, stored_fetched;
  END IF;
END
$$;

DO $$
DECLARE
  inserted_count integer;
  updated_count integer;
  returned_count integer;
  unchanged_count integer;
  input_count integer := 3;
  stored_fetched timestamptz;
  stored_level numeric;
BEGIN
  PERFORM apply_upsert(
    ARRAY['INA', 'INA'],
    ARRAY[18, 18],
    ARRAY[timestamptz '2026-11-01 00:00:00+00', timestamptz '2026-11-02 00:00:00+00'],
    ARRAY[4.00, 5.00],
    ARRAY[timestamptz '2026-11-03 00:00:00+00', timestamptz '2026-11-03 00:00:00+00']
  );

  SELECT
    count(*) FILTER (WHERE inserted),
    count(*) FILTER (WHERE NOT inserted),
    count(*)
  INTO inserted_count, updated_count, returned_count
  FROM apply_upsert(
    ARRAY['INA', 'INA', 'INA'],
    ARRAY[18, 18, 18],
    ARRAY[
      timestamptz '2026-11-01 00:00:00+00',
      timestamptz '2026-11-02 00:00:00+00',
      timestamptz '2026-11-03 00:00:00+00'
    ],
    ARRAY[4.00, 5.50, 6.00],
    ARRAY[
      timestamptz '2026-11-04 00:00:00+00',
      timestamptz '2026-11-04 00:00:00+00',
      timestamptz '2026-11-04 00:00:00+00'
    ]
  );

  unchanged_count := input_count - returned_count;
  IF inserted_count <> 1 OR updated_count <> 1 OR unchanged_count <> 1 THEN
    RAISE EXCEPTION 'batch counts inserted=% updated=% unchanged=% returned=%',
      inserted_count, updated_count, unchanged_count, returned_count;
  END IF;

  SELECT fetched_at INTO stored_fetched
  FROM readings
  WHERE source = 'INA'
    AND station_id = 18
    AND observed_at = timestamptz '2026-11-01 00:00:00+00';
  IF stored_fetched <> timestamptz '2026-11-03 00:00:00+00' THEN
    RAISE EXCEPTION 'batch unchanged row bumped fetched_at to %', stored_fetched;
  END IF;

  SELECT level_m, fetched_at INTO stored_level, stored_fetched
  FROM readings
  WHERE source = 'INA'
    AND station_id = 18
    AND observed_at = timestamptz '2026-11-02 00:00:00+00';
  IF stored_level <> 5.50 OR stored_fetched <> timestamptz '2026-11-04 00:00:00+00' THEN
    RAISE EXCEPTION 'batch update stored level=% fetched=%', stored_level, stored_fetched;
  END IF;
END
$$;
