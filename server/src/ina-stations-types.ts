import type { FetchLike } from "./types.js";

export type InaStationRiver = "PARANA" | "PARAGUAY";

export type InaStationSpec = {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly river: InaStationRiver;
};

export type InaStationLevels = {
  alertMeters: number;
  evacuationMeters: number;
};

export type InaStationTrend = "up" | "down" | "steady";

export type InaStationLatest = {
  meters: number;
  observedAt: string;
};

export type InaStationItem = {
  slug: string;
  name: string;
  river: InaStationRiver;
  lon: number;
  lat: number;
  levels: InaStationLevels | null;
  latest: InaStationLatest | null;
  trend: InaStationTrend | null;
};

export type InaStationsResponse = {
  source: "INA";
  stations: InaStationItem[];
};

export type InaStationsHandlerDeps = {
  fetch?: FetchLike;
  now?: () => Date;
  region?: string | undefined;
  timeoutMs?: number;
  geojsonUrl?: string;
  observationsUrl?: string;
};
