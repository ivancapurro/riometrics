export type RiverStatusLabel = "Normal" | "Alerta" | "Evacuación";

export type MorningReading = {
  height: string | number;
  calendarDate: string;
};

export type VerificationOutcome = "succeeded" | "failed" | "no-new-rows" | "rejected-rows";

export type Verification = {
  at: Date;
  outcome: VerificationOutcome;
};

export type BuildRiverPageInput = {
  reading: MorningReading | null;
  trendBase: MorningReading | null;
  now: Date;
  verification: Verification | null;
};

export type SeriesReading = {
  centimeters: number;
  observedAtUtc: string;
  calendarDate: string;
};

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export type ReadingPageView = {
  kind: "reading";
  heightLabel: string;
  statusLabel: RiverStatusLabel;
  readingDayMonth: string;
  morningReadingLine: string;
  trendLine: string | null;
  referenceLevelsLine: string;
  verificationLine: string | null;
  staleWarning: string | null;
  clockSkewMs: number | null;
};

export type EmptyPageView = {
  kind: "empty";
  emptyMessage: string;
  referenceLevelsLine: string;
  verificationLine: string | null;
};

export type LoadingPageView = {
  kind: "loading";
  message: string;
};

export type UnavailablePageView = {
  kind: "unavailable";
  message: string;
  retryLabel: string;
};

export type RiverContentView = ReadingPageView | EmptyPageView | UnavailablePageView;

export type RiverPageView = RiverContentView | LoadingPageView;
