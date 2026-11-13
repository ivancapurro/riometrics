export const CENTIMETERS_PER_METER = 100;
export const LEVEL_MIN_METERS = -2;
export const LEVEL_MAX_METERS = 15;
export const LEVEL_MIN_CM = LEVEL_MIN_METERS * CENTIMETERS_PER_METER;
export const LEVEL_MAX_CM = LEVEL_MAX_METERS * CENTIMETERS_PER_METER;

/** America/Argentina/Buenos_Aires is UTC−3 year-round (no DST since 2009). */
export const ART_OFFSET_MINUTES = 180;
export const ART_TIME_ZONE = "America/Argentina/Buenos_Aires";
export const ART_MIDNIGHT_CLOCK = "00:00";
export const MORNING_READING_HOUR_ART = 6;
export const MORNING_READING_MINUTE_ART = 0;

export const MS_PER_SECOND = 1_000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

export const INA_ORIGIN = "https://alerta.ina.gob.ar";
export const INA_SERIES_PATH = "/a5/obs/puntual/series";
export const PASO_SERIES_ID = 18;
export const OBSERVATIONS_LOOKBACK_DAYS = 90;
export const INA_TIMEOUT_SECONDS = 15;
export const INA_TIMEOUT_MS = INA_TIMEOUT_SECONDS * MS_PER_SECOND;
export const INA_MAX_BYTES = 2 * 1024 * 1024;
export const INA_USER_AGENT = "Riometrics/1.0 (+https://riometrics.vercel.app)";
