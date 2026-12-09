import { INA_ORIGIN } from "./ina/constants.js";
import type { InaStationSpec } from "./ina-stations-types.js";

export const INA_STATIONS_GEOJSON_URL = `${INA_ORIGIN}/a5/obs/puntual/estaciones?tabla=alturas_prefe&format=geojson`;
export const INA_OBSERVATIONS_PATH = "/a5/obs/puntual/observaciones";
export const INA_STATIONS_TIMEOUT_MS = 8_000;
export const INA_STATIONS_CACHE_MAX_AGE_SECONDS = 3_600;
export const INA_STATIONS_OBSERVATIONS_LOOKBACK_DAYS = 7;
export const INA_STATIONS_OBSERVATIONS_LOOKAHEAD_DAYS = 1;
export const INA_STATIONS_SOURCE = "INA" as const;
export const INA_STATIONS_ERROR_BAD_GATEWAY = "INA no responde.";

export const INA_STATIONS_BBOX = {
  minLon: -62,
  maxLon: -53,
  minLat: -31,
  maxLat: -24,
} as const;

export const INA_STATION_ALLOWLIST: readonly InaStationSpec[] = [
  { id: 14, slug: "posadas", name: "Posadas", river: "PARANA" },
  { id: 15, slug: "ituzaingo", name: "Ituzaingó", river: "PARANA" },
  { id: 17, slug: "itati", name: "Itatí", river: "PARANA" },
  { id: 18, slug: "paso-de-la-patria", name: "Paso de la Patria", river: "PARANA" },
  { id: 19, slug: "corrientes", name: "Corrientes", river: "PARANA" },
  { id: 20, slug: "barranqueras", name: "Barranqueras", river: "PARANA" },
  { id: 22, slug: "bella-vista", name: "Bella Vista", river: "PARANA" },
  { id: 23, slug: "goya", name: "Goya", river: "PARANA" },
  { id: 57, slug: "formosa", name: "Formosa", river: "PARAGUAY" },
  { id: 55, slug: "pilcomayo", name: "Pilcomayo", river: "PARAGUAY" },
] as const;
