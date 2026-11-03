export const CENTIMETERS_PER_METER = 100;
export const LEVEL_MIN_METERS = -2;
export const LEVEL_MAX_METERS = 15;
export const LEVEL_MIN_CM = LEVEL_MIN_METERS * CENTIMETERS_PER_METER;
export const LEVEL_MAX_CM = LEVEL_MAX_METERS * CENTIMETERS_PER_METER;

export const ALERT_HEIGHT_CM = 650;
export const EVACUATION_HEIGHT_CM = 700;

export const STALE_READING_AFTER_HOURS = 34;
export const TREND_YESTERDAY_AGE_DAYS = 1;
export const TREND_MAX_BASE_AGE_DAYS = 7;
export const DAY_AGE_FROM_HOURS = 48;
export const MORNING_READING_HOUR_ART = 6;
export const MORNING_READING_MINUTE_ART = 0;

/** America/Argentina/Buenos_Aires is UTC−3 year-round (no DST since 2009). */
export const ART_OFFSET_MINUTES = 180;
export const ART_TIME_ZONE = "America/Argentina/Buenos_Aires";

export const MS_PER_SECOND = 1_000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

export const SERIES_18_ID = 18;
export const SERIES_18_ORIGIN = "https://alerta.ina.gob.ar";
export const SERIES_18_OBSERVATIONS_PATH = "/a5/obs/puntual/series/18/observaciones";
export const SERIES_18_LOOKBACK_DAYS = 90;

/** Longest history window. One request covers every period; the client slices it. */
export const HISTORY_LOOKBACK_DAYS = 365;
export const HISTORY_PERIOD_DAYS = [30, 90, 365] as const;
export type HistoryPeriodDays = (typeof HISTORY_PERIOD_DAYS)[number];
/** Provisional default (P-1.1). Change this constant to open on another period. */
export const HISTORY_DEFAULT_PERIOD_DAYS: HistoryPeriodDays = 30;

export const HISTORY_TITLE = "Altura en los últimos días";
export const HISTORY_LOADING_TEXT = "Cargando el historial del INA.";
export const HISTORY_EMPTY_PERIOD_TEXT = "Sin lecturas del INA en este período.";
export const HISTORY_ERROR_TEXT = "No se pudo cargar el historial del INA.";
export const HISTORY_GAP_TEXT = "Los cortes de la línea son días sin lectura del INA.";
export const HISTORY_SOURCE_TEXT = "Fuente: INA, escala Paso de la Patria (serie 18).";

export const FORECAST_19_URL =
  "https://alerta.ina.gob.ar/a5/sim/calibrados?estacion_id=19&var_id=2&includeCorr=true";
export const FORECAST_REPORT_URL = "https://alerta.ina.gob.ar/a5/diario/reporte_diario";
/** A forecast issued more than this many days before today gets the stale warning. */
export const FORECAST_STALE_AFTER_DAYS = 8;

export const FORECAST_TITLE = "Tendencia del INA";
export const FORECAST_SCOPE_TEXT =
  "Tendencia para Corrientes. Paso de la Patria no tiene pronóstico propio, así que se usa el de Corrientes.";
export const FORECAST_EMITTED_LEAD = "Emitido por el INA el";
export const FORECAST_STALE_LEAD = "Tendencia vieja: el INA no publicó una nueva desde el";
export const FORECAST_NONE_TEXT = "No hay una tendencia vigente del INA para Corrientes.";
export const FORECAST_LOADING_TEXT = "Cargando la tendencia del INA.";
export const FORECAST_ERROR_TEXT = "No se pudo leer la tendencia del INA.";
export const FORECAST_REPORT_LINK_TEXT = "Leer el informe diario del INA";
export const FORECAST_SOURCE_TEXT = "Fuente: INA, tendencia para Corrientes.";
export const TREND_CHART_LABEL_LEAD = "Tendencia del INA (Corrientes), emitida el";
export const TREND_SHOW_TEXT = "Mostrar tendencia";
export const TREND_HIDE_TEXT = "Ocultar tendencia";

export const INA_TIMEOUT_SECONDS = 15;
export const INA_TIMEOUT_MS = INA_TIMEOUT_SECONDS * MS_PER_SECOND;
/** One extra attempt after a network failure or timeout. Not used for HTTP errors. */
export const INA_NETWORK_RETRIES = 1;
const BYTES_PER_KIBIBYTE = 1024;
const KIBIBYTES_PER_MEBIBYTE = 1024;
/** 2 MiB, the same INA body cap pinned for the server client. */
export const INA_MAX_BYTES = 2 * KIBIBYTES_PER_MEBIBYTE * BYTES_PER_KIBIBYTE;

export const PAGE_TITLE = "Río Paraná en Paso de la Patria";

export const REFERENCE_SOURCE = "INA";
export const RECENT_AGE_LABEL = "recién";
export const EMPTY_READINGS_TEXT = "El INA no tiene lecturas recientes";
export const VERIFICATION_LABEL = "Última verificación";
export const LOADING_TEXT = "Cargando la lectura del INA…";
export const INA_UNAVAILABLE_TEXT = "INA no responde. No se pudo leer la altura del río.";
export const RETRY_LABEL = "Reintentar";
export const STALE_WARNING_LEAD = "Dato viejo";
export const STALE_WARNING_TAIL = "La altura real puede ser otra.";
export const TREND_SPAN_UNIT = "días";

export type ClimateOutlookItem = {
  source: string;
  issuedOn: string;
  summary: string;
  url: string;
  linkText: string;
};

export const CLIMATE_OUTLOOK_TITLE = "Perspectiva del clima";
export const CLIMATE_OUTLOOK_DISCLAIMER =
  "Es una perspectiva climática, no un pronóstico de altura.";
/** Edit by hand each month. See docs/perspectiva-clima.md. */
export const CLIMATE_OUTLOOK_UPDATED_ON = "2026-11-03";
export const CLIMATE_OUTLOOK_UPDATE_LEAD = "Contenido actualizado a mano el";
export const CLIMATE_OUTLOOK_ITEMS: readonly ClimateOutlookItem[] = [
  {
    source: "Boletín de Perspectivas Hidroclimáticas, INA-SMN",
    issuedOn: "2026-10-16",
    summary:
      "El Niño continúa y es probable que sea fuerte en octubre-diciembre de 2026. Para el Litoral se esperan lluvias superiores a lo normal, expresadas como probabilidad y no en milímetros. La perspectiva de los ríos a 30 días es cualitativa: aguas medias, medias altas o altas, sin altura.",
    url: "https://www.argentina.gob.ar/ina/el-nino-situacion-hidrometeorologica-en-argentina",
    linkText: "Ver los boletines del INA",
  },
  {
    source: "Aviso de El Niño, NOAA Climate Prediction Center",
    issuedOn: "2026-10-08",
    summary:
      "El Niño se fortalece. Es probable un evento fuerte a muy fuerte hasta enero-marzo de 2027, con más de 83% de probabilidad.",
    url: "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml",
    linkText: "Ver el aviso de NOAA",
  },
];
