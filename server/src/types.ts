import type { SOURCE_ATTRIBUTION } from "./constants.js";

export type PrefecturaReading = {
  height_m: number;
  observed_at_art: string;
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
