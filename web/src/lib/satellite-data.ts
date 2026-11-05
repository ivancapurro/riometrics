import manifest from "./satellite-data.generated.json";

export type GeoPoint = {
  lon: number;
  lat: number;
};

export type SatellitePoint = {
  lon: number;
  lat: number;
};

export type SatelliteBbox = {
  west: string;
  south: string;
  east: string;
  north: string;
};

export type SatellitePin = {
  name: string;
  at: SatellitePoint;
};

export type SatelliteNormalReference = {
  month: number;
  medianCm: number;
  date: string;
  dateIso: string;
  heightCm: number;
  imagePath?: string;
  worldviewUrl?: string;
};

export type SatelliteLatestReference = {
  date: string;
  dateIso: string;
  heightCm: number;
  cloudy: boolean;
  imagePath?: string;
  worldviewUrl?: string;
};

export type SatelliteCityData = {
  slug: string;
  name: string;
  placeLine: string;
  seriesId: number;
  bbox: SatelliteBbox;
  pins: readonly SatellitePin[];
  riverLabelAt: SatellitePoint;
  latest: SatelliteLatestReference | null;
  normals: readonly SatelliteNormalReference[];
};

export type SatelliteManifest = {
  referenceMonth: number;
  cities: readonly SatelliteCityData[];
};

export const SATELLITE_DATA = manifest as SatelliteManifest;
export const SATELLITE_REFERENCE_MONTH = SATELLITE_DATA.referenceMonth;
export const SATELLITE_CITIES = SATELLITE_DATA.cities;
