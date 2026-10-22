-- Batch upsert for readings.
-- Parameters are parallel arrays of equal length, aligned by index:
--   $1 text[]         source
--   $2 integer[]      station_id
--   $3 timestamptz[]  observed_at
--   $4 numeric[]      level_m
--   $5 timestamptz[]  fetched_at
--
-- Conflict target is the primary key (source, station_id, observed_at).
-- When level_m is unchanged the UPDATE does not run, the row is not returned,
-- and fetched_at stays as stored.
--
-- Count derivation for one batch:
--   inserted  = returned rows where inserted is true  (xmax = 0)
--   updated   = returned rows where inserted is false
--   unchanged = number of input rows minus number of returned rows

INSERT INTO readings (source, station_id, observed_at, level_m, fetched_at)
SELECT
  incoming.source,
  incoming.station_id,
  incoming.observed_at,
  incoming.level_m,
  incoming.fetched_at
FROM unnest(
  $1::text[],
  $2::integer[],
  $3::timestamptz[],
  $4::numeric[],
  $5::timestamptz[]
) AS incoming(source, station_id, observed_at, level_m, fetched_at)
ON CONFLICT (source, station_id, observed_at) DO UPDATE
SET
  level_m = EXCLUDED.level_m,
  fetched_at = EXCLUDED.fetched_at
WHERE readings.level_m IS DISTINCT FROM EXCLUDED.level_m
RETURNING (xmax = 0) AS inserted;
