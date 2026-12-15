import type { SOURCE_ATTRIBUTION } from "./constants.js";

export type PrefecturaReading = {
  height_m: number;
  observed_at_art: string;
  source: typeof SOURCE_ATTRIBUTION;
};

export type PrefecturaStationSpec = {
  readonly slug: string;
  readonly port: string;
  readonly river: string;
  readonly prefecturaId: string;
};

export type PrefecturaStationReading = {
  height_m: number;
  observed_at_art: string;
  prefectura_id: string;
  variation_m: number | null;
  period_h: number | null;
};

export type PrefecturaEstado = "CRECE" | "BAJA" | "ESTACIONARIO";

export type PrefecturaGaugeReading = {
  height_m: number | null;
  estado: PrefecturaEstado;
  variation_m: number | null;
  observed_at_art: string | null;
};

export type PrefecturaStationsResponse = {
  stations: Record<string, PrefecturaStationReading>;
  gauges: Record<string, PrefecturaGaugeReading>;
  source: typeof SOURCE_ATTRIBUTION;
};

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type PrefecturaHandlerDeps = {
  fetch?: FetchLike;
  region?: string | undefined;
  url?: string;
  timeoutMs?: number;
};

export type ErrorPayload = {
  error: string;
};
