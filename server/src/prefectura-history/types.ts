import type { SOURCE_ATTRIBUTION } from "../constants.js";
import type { FetchLike, PrefecturaEstado } from "../types.js";

export type PrefecturaTrend = PrefecturaEstado;

export type PrefecturaHistoryDays = 7 | 30;

export type PrefecturaIngestRow = {
  stationSlug: string;
  prefecturaId: string;
  observedAtIso: string;
  heightM: number;
  variationM: number | null;
  trend: PrefecturaTrend | null;
  alertLevelM: number | null;
  evacuationLevelM: number | null;
};

export type StoredPrefecturaReading = {
  observed_at_art: string;
  height_m: number;
  alert_level_m: number | null;
  evacuation_level_m: number | null;
};

export type HistoryQuery = {
  stationSlug: string;
  sinceIso: string;
};

export interface PrefecturaIngestStore {
  saveAndPrune(
    rows: readonly PrefecturaIngestRow[],
    signal?: AbortSignal,
  ): Promise<{ insertedCount: number }>;
}

export interface PrefecturaHistoryStore {
  readStationHistory(
    query: HistoryQuery,
    signal?: AbortSignal,
  ): Promise<readonly StoredPrefecturaReading[]>;
}

export type PrefecturaHistoryResponse = {
  station: string;
  prefectura_id: string;
  days: PrefecturaHistoryDays;
  source: typeof SOURCE_ATTRIBUTION;
  readings: readonly StoredPrefecturaReading[];
};

export type SqlStatement = {
  readonly text: string;
  readonly params: readonly unknown[];
};

export interface NeonSqlExecutor {
  query(text: string, params?: readonly unknown[]): Promise<readonly Record<string, unknown>[]>;
  transaction(statements: readonly SqlStatement[]): Promise<readonly unknown[]>;
}

export type PrefecturaIngestDeps = {
  fetch?: FetchLike;
  store?: PrefecturaIngestStore;
  env?: Readonly<Record<string, string | undefined>>;
  region?: string | undefined;
  now?: () => Date;
  url?: string;
  timeoutMs?: number;
  logError?: (tag: string, reason: string) => void;
};

export type PrefecturaHistoryDeps = {
  store?: PrefecturaHistoryStore;
  env?: Readonly<Record<string, string | undefined>>;
  region?: string | undefined;
  now?: () => Date;
  logError?: (tag: string, reason: string) => void;
};
