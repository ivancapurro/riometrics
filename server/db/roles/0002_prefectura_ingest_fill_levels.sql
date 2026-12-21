-- Lets the ingest fill a reading's missing levels with ON CONFLICT DO UPDATE.
-- Run before deploying the new INSERT, or every ingest fails on permissions.
-- height_m and observed_at stay write-once: no UPDATE on them.
GRANT UPDATE (variation_m, trend, alert_level_m, evacuation_level_m)
  ON prefectura_readings TO prefectura_ingest;
