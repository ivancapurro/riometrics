export const CENTIMETERS_PER_METER = 100;
export const ALERT_HEIGHT_CM = 650;
export const EVACUATION_HEIGHT_CM = 700;

export const STALE_READING_AFTER_HOURS = 34;
export const DAY_AGE_FROM_HOURS = 48;
export const MORNING_READING_HOUR_ART = 6;
export const MORNING_READING_MINUTE_ART = 0;

/** America/Argentina/Buenos_Aires is UTC−3 year-round (no DST since 2009). */
export const ART_OFFSET_MINUTES = 180;
export const ART_TIME_ZONE = "America/Argentina/Buenos_Aires";

export const MS_PER_MINUTE = 60_000;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

export const REFERENCE_SOURCE = "INA";
export const EMPTY_READINGS_TEXT = "Todavía no hay lecturas";
export const EXAMPLE_DATA_LABEL = "Datos de ejemplo";
export const STALE_WARNING_TEXT =
  "Dato viejo: el INA no publicó la lectura de hoy. La altura real puede ser otra.";
