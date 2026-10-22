export type InaSeries18Point = {
  source: "INA";
  stationId: 18;
  /** River level in metres. */
  levelM: number;
  /** INA's day stamp (00:00 ART); value = that day's morning reading. */
  observedAt: Date;
  fetchedAt: Date;
};

export type Series18SkipReason =
  | "not-an-object"
  | "missing-valor"
  | "non-numeric-valor"
  | "bad-timestart";

export type SkippedSeries18Item = {
  index: number;
  reason: Series18SkipReason;
};

export type Series18ParseResult = {
  points: InaSeries18Point[];
  skipped: SkippedSeries18Item[];
};

export type InaDateRange = {
  timestart: string;
  timeend: string;
};

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export type InaClientOptions = {
  fetch?: FetchLike;
  now?: () => Date;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  userAgent?: string;
};

export type InaSeries18Client = {
  fetchObservations(range: InaDateRange): Promise<Series18ParseResult>;
};
