export const PREFECTURA_URL = "https://contenidosweb.prefecturanaval.gob.ar/alturas/";
export const PREFECTURA_USER_AGENT = "Riometrics/1.0 (+https://riometrics.vercel.app)";
export const PREFECTURA_TIMEOUT_MS = 8_000;
export const PREFECTURA_MAX_BYTES = 2 * 1024 * 1024;

export const ALLOWED_ORIGINS = ["https://riometrics.vercel.app", "https://riometrics.ar"] as const;

export const EXPECTED_REGION = "gru1";
export const CACHE_MAX_AGE_SECONDS = 600;

export const HEIGHT_MIN_METERS = -2;
export const HEIGHT_MAX_METERS = 15;

export const SOURCE_ATTRIBUTION = "Prefectura Naval Argentina";
export const ERROR_MESSAGE_BAD_GATEWAY = "Prefectura no responde.";
export const ERROR_MESSAGE_METHOD_NOT_ALLOWED = "Method not allowed.";

export const PORT_NAME = "PASO DE LA PATRIA";
export const RIVER_NAME = "PARANA";
export const HISTORIC_STATION_ID = "120";

export const SPANISH_MONTH_MAP: Readonly<Record<string, string>> = {
  ENE: "01",
  FEB: "02",
  MAR: "03",
  ABR: "04",
  MAY: "05",
  JUN: "06",
  JUL: "07",
  AGO: "08",
  SEP: "09",
  OCT: "10",
  NOV: "11",
  DIC: "12",
};

export const ART_TIMEZONE_OFFSET = "-03:00";
