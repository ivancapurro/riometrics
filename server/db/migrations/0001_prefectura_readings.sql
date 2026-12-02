CREATE TABLE prefectura_readings (
  station_slug        TEXT        NOT NULL,
  prefectura_id       TEXT        NOT NULL,
  observed_at         TIMESTAMPTZ NOT NULL,
  height_m            NUMERIC(5,2) NOT NULL CHECK (height_m >= -2 AND height_m <= 15),
  variation_m         NUMERIC(5,2) NULL,
  trend               TEXT        NULL CHECK (trend IN ('CRECE', 'BAJA', 'ESTACIONARIO')),
  alert_level_m       NUMERIC(5,2) NULL,
  evacuation_level_m  NUMERIC(5,2) NULL,
  ingested_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (station_slug, observed_at)
);

CREATE INDEX prefectura_readings_observed_at_idx
  ON prefectura_readings (observed_at);
