import type { PrefecturaStationSpec } from "./types.js";

export const PREFECTURA_URL = "https://contenidosweb.prefecturanaval.gob.ar/alturas/";
export const PREFECTURA_USER_AGENT = "Riometrics/1.0 (+https://riometrics.info)";
export const PREFECTURA_TIMEOUT_MS = 8_000;
export const PREFECTURA_MAX_BYTES = 2 * 1024 * 1024;
export const PREFECTURA_STATIONS_MAX_ROWS = 500;

export const ALLOWED_ORIGINS = [
  "https://riometrics.info",
  "https://riometrics.vercel.app",
] as const;

export const EXPECTED_REGION = "gru1";
export const CACHE_MAX_AGE_SECONDS = 600;

export const HEIGHT_MIN_METERS = -2;
export const HEIGHT_MAX_METERS = 20;
/** The CHECK of prefectura_readings.height_m. One row over it would undo the whole insert. */
export const STORED_HEIGHT_MAX_METERS = 15;
/** Upstream gauges include falls and reservoirs (e.g. Iguazú, Salto Grande Arriba) above city scales. */
export const GAUGE_HEIGHT_MAX_METERS = 60;
export const VARIATION_MAX_ABS_METERS = HEIGHT_MAX_METERS - HEIGHT_MIN_METERS;
export const PERIOD_MIN_HOURS = 1;
export const PERIOD_MAX_HOURS = 168;

export const SOURCE_ATTRIBUTION = "Prefectura Naval Argentina";
export const ERROR_MESSAGE_BAD_GATEWAY = "Prefectura no responde.";
export const ERROR_MESSAGE_METHOD_NOT_ALLOWED = "Method not allowed.";
export const ERROR_MESSAGE_BAD_REQUEST = "Query parameters are not allowed.";

export const PORT_NAME = "PASO DE LA PATRIA";
export const RIVER_NAME = "PARANA";
export const HISTORIC_STATION_ID = "120";

export const PREFECTURA_STATION_ALLOWLIST: Readonly<Record<string, PrefecturaStationSpec>> = {
  "paso-de-la-patria": {
    slug: "paso-de-la-patria",
    port: "PASO DE LA PATRIA",
    river: "PARANA",
    prefecturaId: "120",
  },
  corrientes: {
    slug: "corrientes",
    port: "CORRIENTES",
    river: "PARANA",
    prefecturaId: "130",
  },
  barranqueras: {
    slug: "barranqueras",
    port: "BARRANQUERAS",
    river: "PARANA",
    prefecturaId: "140",
  },
  goya: {
    slug: "goya",
    port: "GOYA",
    river: "PARANA",
    prefecturaId: "170",
  },
  parana: {
    slug: "parana",
    port: "PARANA",
    river: "PARANA",
    prefecturaId: "230",
  },
  "santa-fe": {
    slug: "santa-fe",
    port: "SANTA FE",
    river: "PARANA",
    prefecturaId: "240",
  },
  rosario: {
    slug: "rosario",
    port: "ROSARIO",
    river: "PARANA",
    prefecturaId: "280",
  },
  formosa: {
    slug: "formosa",
    port: "FORMOSA",
    river: "PARAGUAY",
    prefecturaId: "510",
  },
  "santo-tome": {
    slug: "santo-tome",
    port: "SANTO TOME",
    river: "URUGUAY",
    prefecturaId: "570",
  },
  "paso-de-los-libres": {
    slug: "paso-de-los-libres",
    port: "PASO DE LOS LIBRES",
    river: "URUGUAY",
    prefecturaId: "610",
  },
  concordia: {
    slug: "concordia",
    port: "CONCORDIA",
    river: "URUGUAY",
    prefecturaId: "700",
  },
  "concepcion-del-uruguay": {
    slug: "concepcion-del-uruguay",
    port: "CONCEPCION DEL URUGUAY",
    river: "URUGUAY",
    prefecturaId: "720",
  },
  gualeguaychu: {
    slug: "gualeguaychu",
    port: "GUALEGUAYCHU",
    river: "GUALEGUAYCHU",
    prefecturaId: "740",
  },
};

export const PREFECTURA_MONTH_MAP: Readonly<Record<string, string>> = {
  ENE: "01",
  JAN: "01",
  FEB: "02",
  MAR: "03",
  ABR: "04",
  APR: "04",
  MAY: "05",
  JUN: "06",
  JUL: "07",
  AGO: "08",
  AUG: "08",
  SEP: "09",
  OCT: "10",
  NOV: "11",
  DIC: "12",
  DEC: "12",
};

export const ART_TIMEZONE_OFFSET = "-03:00";

export const INGEST_MAX_FUTURE_SKEW_MS = 15 * 60 * 1000;
export const HISTORY_ALLOWED_DAYS = [7, 30] as const;
export const HISTORY_DEFAULT_DAYS = 7;
export const HISTORY_CACHE_CONTROL = "public, s-maxage=600, stale-while-revalidate=600";

export const ERROR_MESSAGE_DB_CONFIG = "Prefectura history database is not configured.";
export const ERROR_MESSAGE_DB_UNAVAILABLE = "Prefectura history database is unavailable.";
export const ERROR_MESSAGE_BAD_QUERY = "Invalid query parameters.";
export const ERROR_MESSAGE_NOT_SCHEDULE_RUN = "Not a scheduled run.";
/** CloudEvents type that Vercel Schedules sends to function targets. */
export const SCHEDULE_EVENT_TYPE = "com.vercel.schedule.v1beta";
