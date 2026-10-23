export type Clock = {
  now(): Date;
};

export type FetchedReading = {
  source: string;
  seriesId: number | null;
  stationId: number | null;
  /** Original level text. Never a JavaScript number. */
  level: string;
  observedAt: string;
  raw: string;
};

export type InaClient = {
  fetchReadings(signal: AbortSignal): Promise<readonly FetchedReading[]>;
};

export type AcceptedReading = {
  source: string;
  stationId: number;
  level: string;
  observedAt: string;
  fetchedAt: string;
};

export type RejectReason =
  | "out-of-range"
  | "wrong-series"
  | "future-date"
  | "bad-level"
  | "bad-time"
  | "bad-source";

export type RejectedReading = {
  source: string;
  stationId: number | null;
  raw: string;
  reason: RejectReason;
  fetchedAt: string;
};

export type PersistBatch = {
  accepted: readonly AcceptedReading[];
  rejected: readonly RejectedReading[];
};

export type PersistCounts = {
  inserted: number;
  updated: number;
};

export type IngestRunRecord = {
  source: string;
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  pointsInserted: number;
  pointsUpdated: number;
  pointsRejected: number;
  error: string | null;
};

export type ReadingsStore = {
  persist(batch: PersistBatch, signal: AbortSignal): Promise<PersistCounts>;
  recordRun(run: IngestRunRecord, signal: AbortSignal): Promise<void>;
};

export type PhaseDeadlines = {
  fetch(): AbortSignal;
  persist(): AbortSignal;
  record(): AbortSignal;
};

export type Redactor = (error: unknown) => string;

export type IngestPorts = {
  ina: InaClient;
  store: ReadingsStore;
  clock: Clock;
  deadlines: PhaseDeadlines;
  redact: Redactor;
};
