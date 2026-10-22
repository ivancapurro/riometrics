-- Initial schema for INA readings.
-- Paste into the Neon SQL editor as the database owner. No psql meta-commands.
-- Re-running is a no-op: CREATE TABLE IF NOT EXISTS does not alter an existing table.

-- readings: one river level per source, station, and observation time.
-- level_m is numeric(5,2), so values are stored at hundredths of a metre.
-- observed_at may be at most 1 hour after fetched_at (the check is inclusive).
CREATE TABLE IF NOT EXISTS readings (
  source text NOT NULL,
  station_id integer NOT NULL,
  observed_at timestamptz NOT NULL,
  level_m numeric(5, 2) NOT NULL,
  fetched_at timestamptz NOT NULL,
  PRIMARY KEY (source, station_id, observed_at),
  CONSTRAINT readings_level_m_range CHECK (level_m BETWEEN -2 AND 15),
  CONSTRAINT readings_observed_at_within_fetch CHECK (
    observed_at <= fetched_at + interval '1 hour'
  )
);

-- ingest_runs: one row per ingest attempt.
-- finished_at, ok, and error are NULL while the run is still in progress.
-- ok is true or false once the run has finished. error is set only on failure
-- and is limited to 2000 characters; NULL error passes the length check.
-- The point counters are NOT NULL and start at 0.
CREATE TABLE IF NOT EXISTS ingest_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source text NOT NULL,
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  ok boolean,
  points_inserted integer NOT NULL DEFAULT 0,
  points_updated integer NOT NULL DEFAULT 0,
  points_rejected integer NOT NULL DEFAULT 0,
  error text,
  CONSTRAINT ingest_runs_error_length CHECK (length(error) <= 2000)
);

-- rejected_readings: parser or constraint rejects kept for inspection.
-- Every column is NOT NULL. raw is the original payload, capped at 4000 characters.
CREATE TABLE IF NOT EXISTS rejected_readings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source text NOT NULL,
  station_id integer NOT NULL,
  raw text NOT NULL,
  reason text NOT NULL,
  fetched_at timestamptz NOT NULL,
  CONSTRAINT rejected_readings_raw_length CHECK (length(raw) <= 4000)
);
