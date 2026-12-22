export type { HeightBandStationSlug, HeightBandView } from "./height-band";

import type { HeightBandStationSlug, HeightBandView } from "./height-band";

export type RiverStatusLevel = "below" | "alert" | "evacuation";

export type RiverStatus = {
  level: RiverStatusLevel;
  label: string;
};

export type CityLevels = {
  alertCm: number;
  evacuationCm: number;
};

export type ForecastFormat = "tabprono-central" | "tabprono-paraguay";

export type ForecastSource = {
  format: ForecastFormat;
  stationId: number;
  stationName: string;
  horizonDays: number;
};

export type UpstreamGauge = {
  seriesId: number;
  name: string;
  levels: CityLevels | null;
};

/** A catalog city by slug, or a gauge outside the catalog that carries its own levels. */
export type UpstreamRef = { slug: string } | UpstreamGauge;

export type City = {
  slug: string;
  name: string;
  river: string;
  province: string;
  seriesId: number;
  levels: CityLevels | null;
  forecast: ForecastSource | null;
  upstream: UpstreamRef | null;
};

export type MorningReading = {
  height: string | number;
  calendarDate: string;
  /** The INA stamp in UTC. Missing means no known hour: the reading shows as "por la mañana". */
  observedAtUtc?: string;
};

export type VerificationOutcome = "succeeded" | "failed" | "no-new-rows" | "rejected-rows";

export type Verification = {
  at: Date;
  outcome: VerificationOutcome;
};

export type BuildRiverPageInput = {
  reading: MorningReading | null;
  trendBase: MorningReading | null;
  levels: CityLevels | null;
  stationSlug: HeightBandStationSlug | null;
  now: Date;
  verification: Verification | null;
};

export type SeriesReading = {
  centimeters: number;
  observedAtUtc: string;
  calendarDate: string;
};

export type ForecastPoint = {
  date: string;
  lowerCm: number;
  meanCm: number;
  upperCm: number;
};

export type ForecastRun = {
  issuedDate: string;
  points: readonly ForecastPoint[];
};

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export type PrimarySource = "ina" | "prefectura";

export type ReadingPageView = {
  kind: "reading";
  primarySource: PrimarySource;
  measurement: SeriesReading;
  observedAt: Date;
  heightLabel: string;
  heightBand: HeightBandView | null;
  status: RiverStatus | null;
  sourceLine: string;
  morningReadingLine: string | null;
  trendLine: string | null;
  prefecturaTrendLine: string | null;
  referenceLevelsLine: string | null;
  verificationLine: string | null;
  staleWarning: string | null;
  notice: string | null;
  clockSkewMs: number | null;
};

export type EmptyPageView = {
  kind: "empty";
  emptyMessage: string;
  referenceLevelsLine: string | null;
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

export type UpstreamTrendArrow = "up" | "down" | "steady";

export type UpstreamReadingView = {
  readingLine: string;
  staleWarning: string | null;
  trendArrow: UpstreamTrendArrow | null;
};

export type RiverContentView = ReadingPageView | EmptyPageView | UnavailablePageView;

export type RiverPageView = RiverContentView | LoadingPageView;
