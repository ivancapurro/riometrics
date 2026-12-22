import { siglaLabel } from "./siglas";
import type { City } from "./types";

export const CENTIMETERS_PER_METER = 100;
export const LEVEL_MIN_METERS = -2;
export const LEVEL_MAX_METERS = 15;
export const LEVEL_MIN_CM = LEVEL_MIN_METERS * CENTIMETERS_PER_METER;
export const LEVEL_MAX_CM = LEVEL_MAX_METERS * CENTIMETERS_PER_METER;

export const STALE_READING_AFTER_HOURS = 40;
export const TREND_YESTERDAY_AGE_DAYS = 1;
export const TREND_MAX_BASE_AGE_DAYS = 7;
export const DAY_AGE_FROM_HOURS = 48;
export const MORNING_READING_HOUR_ART = 6;
export const MORNING_READING_MINUTE_ART = 0;
/** INA's daily stamp: 00:00 ART means the reading has no real hour. */
export const ART_MIDNIGHT_CLOCK = "00:00";

/** America/Argentina/Buenos_Aires is UTC−3 year-round (no DST since 2009). */
export const ART_OFFSET_MINUTES = 180;
export const ART_TIME_ZONE = "America/Argentina/Buenos_Aires";

export const MS_PER_SECOND = 1_000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;

export const INA_ORIGIN = "https://alerta.ina.gob.ar";
export const OPEN_METEO_ORIGIN = "https://api.open-meteo.com";
export const OPENFREEMAP_ORIGIN = "https://tiles.openfreemap.org";
export const OPENFREEMAP_POSITRON_STYLE_URL = `${OPENFREEMAP_ORIGIN}/styles/positron`;
export const PREFECTURA_API_ORIGIN = "https://riometrics-server.vercel.app";
export const PREFECTURA_API_PATH = "/api/prefectura/stations";
export const INA_STATIONS_API_PATH = "/api/ina/stations";
export const INA_STATIONS_TIMEOUT_SECONDS = 12;
export const INA_STATIONS_TIMEOUT_MS = INA_STATIONS_TIMEOUT_SECONDS * MS_PER_SECOND;
export const STATIONS_MAP_TITLE = "Cómo viene el río arriba";
export const STATIONS_MAP_NO_DATA_TEXT = "Sin dato";
export const STATIONS_MAP_STALE_TEXT = "Dato viejo";
export const STATIONS_MAP_UNAVAILABLE_TEXT = "Sin dato del INA para el mapa de estaciones.";
export const STATIONS_MAP_TREND_UP_LABEL = "Sube";
export const STATIONS_MAP_TREND_DOWN_LABEL = "Baja";
export const STATIONS_MAP_TREND_STEADY_LABEL = "Estacionado";
export const STATIONS_MAP_TREND_NO_DATA_MARK = "--";
export const STATIONS_MAP_FOOTER_TEXT =
  "Datos: INA. No es una alerta oficial. Ubicaciones aproximadas.";
export const STATIONS_MAP_INA_LINK_URL = `${INA_ORIGIN}/`;
export const STATIONS_MAP_ATTRIBUTION = "Datos: INA (CC BY 4.0)";
export const STATIONS_MAP_LOCALE = {
  "Map.Title": "Mapa de estaciones del INA",
  "Popup.Close": "Cerrar",
  "CooperativeGesturesHandler.MobileHelpText": "Usá dos dedos para mover el mapa",
  "CooperativeGesturesHandler.WindowsHelpText": "Usá Ctrl y la rueda para acercar el mapa",
  "CooperativeGesturesHandler.MacHelpText": "Usá ⌘ y la rueda para acercar el mapa",
} as const;
export const PREFECTURA_STATION_IDS: Readonly<Record<string, string>> = {
  "paso-de-la-patria": "120",
  corrientes: "130",
  barranqueras: "140",
  goya: "170",
  parana: "230",
  "santa-fe": "240",
  rosario: "280",
  formosa: "510",
  "santo-tome": "570",
  "paso-de-los-libres": "610",
  concordia: "700",
  "concepcion-del-uruguay": "720",
  gualeguaychu: "740",
};
export const PREFECTURA_TIMEOUT_SECONDS = 8;
export const PREFECTURA_TIMEOUT_MS = PREFECTURA_TIMEOUT_SECONDS * MS_PER_SECOND;
export const PREFECTURA_STALE_AFTER_HOURS = 34;
export const PRIMARY_SOURCE_TIE_HOURS = 3;
export const INA_SOURCE_LABEL = "INA";
export const PREFECTURA_PRIMARY_SOURCE_LABEL = "Prefectura Naval";
export const SOURCE_LINE_SEPARATOR = " · ";
export const SOURCE_LINE_ART_MARKER = "(ART)";
export const SITE_ORIGIN = "https://riometrics.vercel.app";
export const SERVER_FETCH_TIMEOUT_MS = 8_000;
export const CITY_REVALIDATE_SECONDS = 1800;
export const UNOFFICIAL_NOTICE_TEXT = "No es una alerta oficial.";
export const CITY_OFFICIAL_REFERRAL_TEXT =
  "Ante una emergencia, seguí las indicaciones de Defensa Civil y de tu Municipio.";
export const CITY_SNAPSHOT_NO_DATA_TEXT = "Sin dato";
export const NEXT_BUILD_PHASE = "phase-production-build";
export const PREFECTURA_VARIATION_MAX_ABS_METERS = LEVEL_MAX_METERS - LEVEL_MIN_METERS;
export const PREFECTURA_PERIOD_MIN_HOURS = 1;
export const PREFECTURA_PERIOD_MAX_HOURS = 168;
export const PREFECTURA_TREND_RISE_TEXT = "Crece";
export const PREFECTURA_TREND_FALL_TEXT = "Baja";
export const PREFECTURA_TREND_LEVEL_TEXT = "Sin cambios";
export const PREFECTURA_TREND_SPAN_LEAD = "en";
export const PREFECTURA_TREND_HOUR_UNIT = "h";
export const PREFECTURA_SOURCE = "Prefectura Naval Argentina";
export const PREFECTURA_LEAD = "Prefectura:";
export const PREFECTURA_STALE_LEAD = "Prefectura: dato viejo";
export const PREFECTURA_UNAVAILABLE_TEXT = "Prefectura: sin dato";
export const PREFECTURA_HISTORY_API_PATH = "/api/prefectura/history";
export const PREFECTURA_HISTORY_DAYS = [7, 30] as const;
export type PrefecturaHistoryDays = (typeof PREFECTURA_HISTORY_DAYS)[number];
export const PREFECTURA_HISTORY_DEFAULT_DAYS: PrefecturaHistoryDays = 7;
export const PREFECTURA_HISTORY_GAP_HOURS = 6;
export const PREFECTURA_HISTORY_MIN_POINTS = 2;
export const PREFECTURA_HISTORY_TITLE = "Prefectura Naval, lecturas puntuales";
export const PREFECTURA_HISTORY_UNAVAILABLE_TEXT = "Sin historial de Prefectura por ahora.";
export const PREFECTURA_HISTORY_TOO_FEW_TEXT =
  "Todavía hay pocas lecturas de Prefectura para graficar.";
export const PREFECTURA_HISTORY_PARTIAL_LEAD = "Hay datos solo desde el";
export const OPEN_METEO_FORECAST_PATH = "/v1/forecast";
export const OPEN_METEO_HOME_URL = "https://open-meteo.com/";
export const OPEN_METEO_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";
export const INA_SERIES_PATH = "/a5/obs/puntual/series";
export const INA_CALIBRADOS_PATH = "/a5/sim/calibrados";
export const INA_CALIBRADOS_VARIABLE_ID = 2;
export const OBSERVATIONS_LOOKBACK_DAYS = 90;
/** Today and the previous days, inclusive, in the ART calendar. */
export const PAST_DAY_LOOKBACK_DAYS = 30;
/** Extra ART day fetched so the oldest selectable day can compare with the day before. */
export const PAST_DAY_FETCH_EXTRA_DAYS = 1;

/** Longest history window. One request covers every period; the client slices it. */
export const HISTORY_LOOKBACK_DAYS = 365;
export const HISTORY_PERIOD_DAYS = [7, 30, 90, 365] as const;
export type HistoryPeriodDays = (typeof HISTORY_PERIOD_DAYS)[number];
/** Provisional default (P-1.1). Change this constant to open on another period. */
export const HISTORY_DEFAULT_PERIOD_DAYS: HistoryPeriodDays = 30;

export const HISTORY_TITLE = "Altura y tendencia";
export const UPSTREAM_STRIP_TITLE = "Aguas arriba";
export const UPSTREAM_STRIP_HINT = "De más lejos hacia acá";
export const UPSTREAM_ARROW_UP_LABEL = "sube";
export const UPSTREAM_ARROW_DOWN_LABEL = "baja";
export const UPSTREAM_ARROW_STEADY_LABEL = "quieto";
export const UPSTREAM_SOURCE_LINE = `Fuente: ${PREFECTURA_SOURCE}`;
/** Upstream gauges include falls and reservoirs (e.g. Iguazú, Salto Grande Arriba) above city scales. */
export const UPSTREAM_GAUGE_MAX_METERS = 60;
export const HISTORY_LOADING_TEXT = "Cargando el historial del INA.";
export const HISTORY_EMPTY_PERIOD_TEXT = "Sin lecturas del INA en este período.";
export const HISTORY_ERROR_TEXT = "No se pudo cargar el historial del INA.";
export const HISTORY_GAP_TEXT = "Los cortes de la línea son días sin lectura del INA.";
export const RIVER_REFRESH_INTERVAL_MS = 30 * MS_PER_MINUTE;
/** Minimum gap between auto-refresh triggers so visibilitychange + focus coalesce into one wave. */
export const RIVER_REFRESH_COOLDOWN_MS = 3 * MS_PER_SECOND;

export const FORECAST_REPORT_URL = "https://alerta.ina.gob.ar/a5/diario/reporte_diario";
/** A forecast issued more than this many days before today gets the stale warning. */
export const FORECAST_STALE_AFTER_DAYS = 8;

export const FORECAST_TITLE = "Tendencia del INA (Inst. Nacional del Agua)";
export const FORECAST_HORIZON_LEAD = "Tendencia a";
export const FORECAST_EMITTED_LEAD = "Emitido por el INA el";
export const FORECAST_STALE_LEAD = "Tendencia vieja: el INA no publicó una nueva desde el";
export const FORECAST_EXPIRED_TEXT = "No hay una tendencia vigente del INA para esta ciudad";
export const FORECAST_NOT_PUBLISHED_TEXT = "El INA no publica una tendencia para esta ciudad";
export const FORECAST_LOADING_TEXT = "Cargando la tendencia del INA.";
export const FORECAST_ERROR_TEXT = "No se pudo leer la tendencia del INA.";
export const FORECAST_REPORT_LINK_TEXT = "Leer el informe diario del INA";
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
export const SERVER_FETCH_MAX_BYTES = INA_MAX_BYTES;

export const BRAND_NAME = "Riometrics";
export const CITY_HEADLINE_LEAD = "Altura del río en";
export const CITY_QUERY_PARAM = "ciudad";
export const LAST_CITY_STORAGE_KEY = "riometrics.ciudad";
export const LAST_READINGS_STORAGE_KEY = "riometrics.ultimas-lecturas";
export const DEFAULT_CITY_SLUG = "paso-de-la-patria";

export const ALERT_LEVEL_LABEL = "Alerta";
export const EVACUATION_LEVEL_LABEL = "Evacuación";
export const STATUS_BELOW_TEXT = "Debajo del nivel de alerta";
export const STATUS_ALERT_TEXT = "Sobre nivel de alerta";
export const STATUS_EVACUATION_TEXT = "Sobre nivel de evacuación";

export const RECENT_AGE_LABEL = "recién";
export const EMPTY_READINGS_TEXT = "El INA no tiene lecturas recientes";
export const VERIFICATION_LABEL = "Última verificación";
export const LOADING_TEXT = "Cargando la lectura del INA…";
export const INA_UNAVAILABLE_TEXT = "INA no responde. No se pudo leer la altura del río.";
export const LAST_KNOWN_NOTICE_TEXT =
  "El INA no responde. Mostramos la última altura que vimos en este dispositivo.";
export const RETRY_LABEL = "Reintentar";
export const STALE_WARNING_LEAD = "Dato viejo";
export const STALE_WARNING_TAIL =
  "el INA no publicó la lectura de hoy, la altura real puede ser otra.";
export const TREND_SPAN_UNIT = "días";
export const MORNING_READING_LEAD = "Medido el";
export const INA_READING_NOTE_TAIL = "(dato del INA, se publica cerca del mediodía)";
export const PAST_DAY_DATE_LABEL = "Altura de un día";
export const PAST_DAY_DATE_PLACEHOLDER = "Elegir fecha";
export const PAST_DAY_RANGE_HINT = "Solo se puede elegir hasta 30 días atrás";
export const PAST_DAY_CALENDAR_LABEL = "Elegir fecha";
export const PAST_DAY_PREVIOUS_MONTH_LABEL = "Mes anterior";
export const PAST_DAY_NEXT_MONTH_LABEL = "Mes siguiente";
export const PAST_DAY_PREVIOUS_LABEL = "Día anterior";
export const PAST_DAY_NEXT_LABEL = "Día siguiente";
export const PAST_DAY_APPLY_LABEL = "Elegir";
export const PAST_DAY_RETURN_LABEL = "Volver a hoy";
export const PAST_DAY_CHIP_LEAD = "Viendo un día pasado";
export const PAST_DAY_LIVE_LEAD = "Viendo el";
export const PAST_DAY_DATE_JOIN = " · ";
export const PAST_DAY_MORNING_NOTE = "lectura de la mañana";
export const PAST_DAY_RELATIVE_LEAD = "respecto del";
export const PAST_DAY_EQUAL_LEAD = "igual que el";
export const PAST_DAY_MISSING_TEXT = "Sin dato para ese día";
export const PAST_DAY_ERROR_TEXT = "No se pudo leer la altura del INA.";
export const MORNING_READING_PHRASE = "por la mañana";
export const CLOCK_READING_LEAD = "a las";
export const SOURCES_TITLE = "Fuentes y siglas";
export const TREND_RISE_TEXT = "Subió";
export const TREND_FALL_TEXT = "Bajó";
export const TREND_LEVEL_TEXT = "Igual desde el";

export const UPSTREAM_TITLE_LEAD = "Río arriba:";
export const UPSTREAM_LOADING_TEXT = "Cargando la lectura río arriba…";
export const UPSTREAM_NOTE_TEXT =
  "Lo que pasa río arriba llega acá después. Cuánto tarda depende del caudal; no hay un dato oficial.";
export const UPSTREAM_NO_LEVELS_TEXT = "sin niveles de referencia";
export const UPSTREAM_UNAVAILABLE_LEAD = "Sin dato del INA para";
export const UPSTREAM_SOURCE_LEAD = `Fuente: ${siglaLabel("INA")}, escala`;
export const UPSTREAM_LINE_SEPARATOR = " · ";

export const NOAA_ENSO_DISCUSSION_URL =
  "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml";
export const NOAA_RONI_URL = "https://www.cpc.ncep.noaa.gov/data/indices/RONI.ascii.txt";
export const NOAA_TIMEOUT_MS = 15 * MS_PER_SECOND;
/** Fuerza de El Niño o La Niña según el valor absoluto del RONI. */
export const ENSO_MODERATE_RONI = 1;
export const ENSO_STRONG_RONI = 1.5;
/** Probabilidades del aviso, en porcentaje. Por debajo de ENSO_LIKELY_PERCENT no hay línea. */
export const ENSO_LIKELY_PERCENT = 50;
export const ENSO_VERY_LIKELY_PERCENT = 70;

export const ENSO_NOT_A_FORECAST_TEXT =
  "No es un pronóstico del río: es una tendencia. Para la altura de hoy mirá el gráfico de arriba.";
export const ENSO_SOURCE_LEAD = "Dato de NOAA (EE. UU.), actualizado el";
export const ENSO_SOURCE_LINK_TEXT = "Fuente: NOAA, ENSO Diagnostic Discussion";
export const ENSO_NEXT_UPDATE_LEAD = "Próxima actualización:";

/** Paso de la Patria, Corrientes. The only rain point (P-7.1). */
export const RAIN_LATITUDE = -27.3172;
export const RAIN_LONGITUDE = -58.5725;
export const RAIN_FORECAST_DAYS = 7;
export const RAIN_PLACE_NAME = "Paso de la Patria";
export const RAIN_TITLE = "Lluvia prevista (7 días)";
export const RAIN_LOADING_TEXT = "Cargando la lluvia prevista.";
export const RAIN_ERROR_TEXT = "Sin pronóstico de lluvia";
export const RAIN_MISSING_TEXT = "sin dato";
export const RAIN_UNIT = "mm";
export const RAIN_ATTRIBUTION_LEAD = "Datos de lluvia:";
export const OPEN_METEO_NAME = "Open-Meteo.com";
export const OPEN_METEO_LICENSE_NAME = "CC BY 4.0";
export const RAIN_CONSULTED_LEAD = "Consultado el";
export const RAIN_CONSULTED_TAIL = "(ART).";

export const SATELLITE_TITLE = "El río desde el satélite";
export const SATELLITE_SUBTITLE =
  "Cómo está el río ahora comparado con un nivel normal para esta época.";
export const SATELLITE_LATEST_LABEL = "Última imagen";
export const SATELLITE_INFO_LABEL = "Cómo se elige la última imagen";
export const SATELLITE_INFO_TEXT =
  "Se actualiza a diario buscando la pasada más reciente del satélite Sentinel-2 donde se vea el río y el suelo despejados (sin nubes ni datos faltantes) y con altura registrada por el INA para ese día.";
export const SATELLITE_NORMAL_LABEL = "Nivel normal";
export const SATELLITE_LABEL_SEPARATOR = " · ";
export const SATELLITE_RIVER_LABEL = "río Paraná";
export const SATELLITE_IMAGE_ALT_LEAD = "Imagen de satélite del río Paraná en";
export const SATELLITE_ALL_ERROR_TEXT = "No hay imagen";
export const SATELLITE_SOURCE_LEAD = "alturas INA (Inst. Nacional del Agua), serie";
export const SATELLITE_CLOUD_TEXT = "con nubes";
export const SATELLITE_SOURCES_LINE =
  "Imágenes satelitales: Copernicus Sentinel-2 en color real (datos modificados de Copernicus Sentinel). Alturas: INA (Inst. Nacional del Agua).";
export const SATELLITE_IMAGE_WIDTH = 712;
export const SATELLITE_IMAGE_HEIGHT = 488;
export const SATELLITE_IMAGE_MAX_BYTES = 250_000;

const PARANA = "Río Paraná";
const PARAGUAY = "Río Paraguay";
const URUGUAY = "Río Uruguay";

/**
 * Ciudades que se muestran, agrupadas por río. Niveles en centímetros, de
 * /a5/obs/puntual/estaciones (nivel_alerta, nivel_evacuacion). Ids de serie
 * verificados contra /a5/obs/puntual/series/{id}/observaciones.
 */
export const CITIES: readonly City[] = [
  {
    slug: "paso-de-la-patria",
    name: "Paso de la Patria",
    river: PARANA,
    province: "Corrientes",
    seriesId: 18,
    levels: { alertCm: 650, evacuationCm: 700 },
    forecast: {
      format: "tabprono-central",
      stationId: 19,
      stationName: "Corrientes",
      horizonDays: 14,
    },
    // Itatí (serie 17) is not a catalog city. Its levels come from /a5/obs/puntual/estaciones.
    upstream: { seriesId: 17, name: "Itatí", levels: { alertCm: 680, evacuationCm: 750 } },
  },
  {
    slug: "corrientes",
    name: "Corrientes",
    river: PARANA,
    province: "Corrientes",
    seriesId: 19,
    levels: { alertCm: 650, evacuationCm: 700 },
    forecast: {
      format: "tabprono-central",
      stationId: 19,
      stationName: "Corrientes",
      horizonDays: 14,
    },
    upstream: { slug: "paso-de-la-patria" },
  },
  {
    slug: "barranqueras",
    name: "Barranqueras",
    river: PARANA,
    province: "Chaco",
    seriesId: 20,
    levels: { alertCm: 600, evacuationCm: 650 },
    forecast: {
      format: "tabprono-central",
      stationId: 20,
      stationName: "Barranqueras",
      horizonDays: 14,
    },
    upstream: { slug: "paso-de-la-patria" },
  },
  {
    slug: "goya",
    name: "Goya",
    river: PARANA,
    province: "Corrientes",
    seriesId: 23,
    levels: { alertCm: 520, evacuationCm: 570 },
    forecast: { format: "tabprono-central", stationId: 23, stationName: "Goya", horizonDays: 14 },
    upstream: { slug: "corrientes" },
  },
  {
    slug: "parana",
    name: "Paraná",
    river: PARANA,
    province: "Entre Ríos",
    seriesId: 29,
    levels: { alertCm: 470, evacuationCm: 500 },
    forecast: { format: "tabprono-central", stationId: 29, stationName: "Paraná", horizonDays: 14 },
    upstream: { slug: "goya" },
  },
  {
    slug: "santa-fe",
    name: "Santa Fe",
    river: PARANA,
    province: "Santa Fe",
    seriesId: 30,
    levels: { alertCm: 530, evacuationCm: 570 },
    forecast: {
      format: "tabprono-central",
      stationId: 30,
      stationName: "Santa Fe",
      horizonDays: 14,
    },
    upstream: { slug: "goya" },
  },
  {
    slug: "rosario",
    name: "Rosario",
    river: PARANA,
    province: "Santa Fe",
    seriesId: 34,
    levels: { alertCm: 500, evacuationCm: 525 },
    forecast: {
      format: "tabprono-central",
      stationId: 34,
      stationName: "Rosario",
      horizonDays: 14,
    },
    upstream: { slug: "parana" },
  },
  {
    slug: "formosa",
    name: "Formosa",
    river: PARAGUAY,
    province: "Formosa",
    seriesId: 57,
    levels: { alertCm: 780, evacuationCm: 830 },
    forecast: {
      format: "tabprono-paraguay",
      stationId: 57,
      stationName: "Formosa",
      horizonDays: 8,
    },
    upstream: null,
  },
  {
    slug: "santo-tome",
    name: "Santo Tomé",
    river: URUGUAY,
    province: "Corrientes",
    seriesId: 68,
    levels: { alertCm: 1150, evacuationCm: 1250 },
    forecast: null,
    upstream: null,
  },
  {
    slug: "paso-de-los-libres",
    name: "Paso de los Libres",
    river: URUGUAY,
    province: "Corrientes",
    seriesId: 72,
    levels: { alertCm: 750, evacuationCm: 850 },
    forecast: null,
    upstream: { slug: "santo-tome" },
  },
  {
    slug: "concordia",
    name: "Concordia",
    river: URUGUAY,
    province: "Entre Ríos",
    seriesId: 79,
    levels: { alertCm: 1100, evacuationCm: 1250 },
    forecast: null,
    upstream: { slug: "paso-de-los-libres" },
  },
  {
    slug: "concepcion-del-uruguay",
    name: "Concepción del Uruguay",
    river: URUGUAY,
    province: "Entre Ríos",
    seriesId: 81,
    levels: { alertCm: 530, evacuationCm: 630 },
    forecast: null,
    upstream: { slug: "concordia" },
  },
  {
    slug: "gualeguaychu",
    name: "Gualeguaychú",
    river: URUGUAY,
    province: "Entre Ríos",
    seriesId: 99,
    levels: { alertCm: 350, evacuationCm: 380 },
    forecast: null,
    upstream: { slug: "concepcion-del-uruguay" },
  },
];
