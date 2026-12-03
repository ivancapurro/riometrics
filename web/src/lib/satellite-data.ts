import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

const EMPTY_MANIFEST: SatelliteManifest = {
  referenceMonth: 0,
  cities: [],
};

export function loadSatelliteManifest(manifestPath = defaultManifestPath()): SatelliteManifest {
  if (!existsSync(/*turbopackIgnore: true*/ manifestPath)) {
    return EMPTY_MANIFEST;
  }
  try {
    const raw = readFileSync(/*turbopackIgnore: true*/ manifestPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<SatelliteManifest> | null;
    if (parsed === null || typeof parsed !== "object") {
      return EMPTY_MANIFEST;
    }
    return {
      referenceMonth:
        typeof parsed.referenceMonth === "number"
          ? parsed.referenceMonth
          : EMPTY_MANIFEST.referenceMonth,
      cities: Array.isArray(parsed.cities)
        ? (parsed.cities as readonly SatelliteCityData[])
        : EMPTY_MANIFEST.cities,
    };
  } catch {
    return EMPTY_MANIFEST;
  }
}

function defaultManifestPath(): string {
  return join(process.cwd(), "src/lib/satellite-data.generated.json");
}
