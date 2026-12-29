import rankedFile from "./annual-peaks-ranked.json";
import { isCalendarDate, parseCalendarDate } from "./calendar-date";
import { CENTIMETERS_PER_METER, LEVEL_MIN_CM, PAST_LEVEL_MAX_CM } from "./constants";
import type { SeriesReading } from "./types";

export class AnnualPeaksError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnnualPeaksError";
  }
}

export type AnnualPeak = {
  year: number;
  centimeters: number;
  date: string;
  incomplete: boolean;
  inProgress: boolean;
  throughDate: string | null;
};

/** An INA reading left out because it stands far above the day before and the day after. */
export type DiscardedReading = {
  date: string;
  centimeters: number;
};

export type AnnualPeakCatalog = {
  source: string;
  seriesId: number;
  fromYear: number;
  missingYears: readonly number[];
  discarded: readonly DiscardedReading[];
  peaks: readonly AnnualPeak[];
};

export type PeakRanking = {
  rows: readonly AnnualPeak[];
  inProgressNote: AnnualPeak | null;
};

export const ANNUAL_PEAK_RANK_COUNT = 10;

const IN_PROGRESS_YEAR_COUNT = 1;

/** By city slug. `scripts/annual-peaks.mjs` writes the file and leaves out who does not qualify. */
const RANKED_CATALOGS: ReadonlyMap<string, AnnualPeakCatalog> = parseCatalogs(rankedFile);

export function annualPeaksFor(citySlug: string): AnnualPeakCatalog | null {
  return RANKED_CATALOGS.get(citySlug) ?? null;
}

export function parseCatalogs(value: unknown): ReadonlyMap<string, AnnualPeakCatalog> {
  const entries = Object.entries(requiredRecord(value));
  return new Map(entries.map(([slug, catalog]) => [slug, parseAnnualPeaks(catalog)]));
}

export function parseAnnualPeaks(value: unknown): AnnualPeakCatalog {
  const record = requiredRecord(value);
  const fromYear = requiredInt(record.fromYear, "fromYear");
  const peaks = requiredPeaks(record.peaks).map(parsePeak);
  assertCatalog(peaks, fromYear);
  return {
    source: requiredSource(record.source),
    seriesId: requiredInt(record.seriesId, "seriesId"),
    fromYear,
    missingYears: requiredArray(record.missingYears).map((year) => requiredInt(year, "year")),
    discarded: requiredArray(record.discarded).map(parseDiscarded),
    peaks,
  };
}

export function peakRanking(peaks: readonly AnnualPeak[], live: SeriesReading | null): PeakRanking {
  const adjusted = peaks.map((peak) => withLivePeak(peak, live));
  const highest = [...adjusted].sort(byPeakRank).slice(0, ANNUAL_PEAK_RANK_COUNT);
  const rows = highest.sort(byPeakYearAsc);
  return { rows, inProgressNote: inProgressAside(rows, adjusted) };
}

/** Bars go up to the whole metre above the highest peak of the city. */
export function barScaleMaxCm(ranking: PeakRanking): number {
  const heights = ranking.rows.map((peak) => peak.centimeters);
  return Math.ceil(Math.max(0, ...heights) / CENTIMETERS_PER_METER) * CENTIMETERS_PER_METER;
}

function withLivePeak(peak: AnnualPeak, live: SeriesReading | null): AnnualPeak {
  if (!sameInProgressYear(peak, live)) {
    return peak;
  }
  // The stored peak covers the whole year. A later, lower reading must not replace it.
  return raisedPeak(peak, live);
}

function sameInProgressYear(peak: AnnualPeak, live: SeriesReading | null): live is SeriesReading {
  return (
    live !== null && peak.inProgress && parseCalendarDate(live.calendarDate).year === peak.year
  );
}

function raisedPeak(peak: AnnualPeak, live: SeriesReading): AnnualPeak {
  const throughDate = laterDate(peak.throughDate ?? peak.date, live.calendarDate);
  if (live.centimeters <= peak.centimeters) {
    return { ...peak, throughDate };
  }
  return { ...peak, centimeters: live.centimeters, date: live.calendarDate, throughDate };
}

function laterDate(left: string, right: string): string {
  return left > right ? left : right;
}

function byPeakRank(left: AnnualPeak, right: AnnualPeak): number {
  if (left.centimeters !== right.centimeters) {
    return right.centimeters - left.centimeters;
  }
  return right.date.localeCompare(left.date);
}

function byPeakYearAsc(left: AnnualPeak, right: AnnualPeak): number {
  return left.year - right.year;
}

function inProgressAside(
  rows: readonly AnnualPeak[],
  adjusted: readonly AnnualPeak[],
): AnnualPeak | null {
  const current = adjusted.find((peak) => peak.inProgress);
  if (current === undefined || rows.some((peak) => peak.year === current.year)) {
    return null;
  }
  return current;
}

function assertCatalog(peaks: readonly AnnualPeak[], fromYear: number): void {
  assertUniqueYears(peaks);
  assertYearsInRange(peaks, fromYear);
  assertOneInProgress(peaks);
}

function assertUniqueYears(peaks: readonly AnnualPeak[]): void {
  const years = new Set<number>();
  for (const peak of peaks) {
    if (years.has(peak.year)) {
      throw new AnnualPeaksError(`Year ${peak.year} is duplicated`);
    }
    years.add(peak.year);
  }
}

function assertYearsInRange(peaks: readonly AnnualPeak[], fromYear: number): void {
  for (const peak of peaks) {
    if (peak.year < fromYear) {
      throw new AnnualPeaksError(`Year ${peak.year} is before ${fromYear}`);
    }
  }
}

function assertOneInProgress(peaks: readonly AnnualPeak[]): void {
  const count = peaks.filter((peak) => peak.inProgress).length;
  if (count !== IN_PROGRESS_YEAR_COUNT) {
    throw new AnnualPeaksError("The catalog needs one in-progress year");
  }
}

function parsePeak(value: unknown): AnnualPeak {
  const record = requiredRecord(value);
  return assertPeak({
    year: requiredInt(record.year, "year"),
    centimeters: requiredCentimeters(record.centimeters),
    date: requiredDate(record.date),
    incomplete: requiredBoolean(record.incomplete, "incomplete"),
    inProgress: requiredBoolean(record.inProgress, "inProgress"),
    throughDate: optionalDate(record.throughDate),
  });
}

function parseDiscarded(value: unknown): DiscardedReading {
  const record = requiredRecord(value);
  return {
    date: requiredDate(record.date),
    centimeters: requiredCentimeters(record.centimeters),
  };
}

function assertPeak(peak: AnnualPeak): AnnualPeak {
  assertDateYear(peak.date, peak.year);
  assertThroughDate(peak);
  return peak;
}

function assertThroughDate(peak: AnnualPeak): void {
  if (peak.inProgress) {
    assertInProgressThrough(peak);
    return;
  }
  if (peak.throughDate !== null) {
    throw new AnnualPeaksError(`Closed year ${peak.year} cannot have a through date`);
  }
}

function assertInProgressThrough(peak: AnnualPeak): void {
  if (peak.throughDate === null) {
    throw new AnnualPeaksError(`In-progress year ${peak.year} needs a through date`);
  }
  assertDateYear(peak.throughDate, peak.year);
}

function assertDateYear(date: string, year: number): void {
  if (parseCalendarDate(date).year !== year) {
    throw new AnnualPeaksError(`Date ${date} is not in ${year}`);
  }
}

function requiredCentimeters(value: unknown): number {
  const centimeters = requiredInt(value, "centimeters");
  if (centimeters < LEVEL_MIN_CM || centimeters > PAST_LEVEL_MAX_CM) {
    throw new AnnualPeaksError(`Centimeters ${centimeters} are outside the INA range`);
  }
  return centimeters;
}

function requiredSource(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new AnnualPeaksError("Annual peaks need a source");
  }
  return value;
}

function requiredPeaks(value: unknown): unknown[] {
  const peaks = requiredArray(value);
  if (peaks.length === 0) {
    throw new AnnualPeaksError("Annual peaks need at least one year");
  }
  return peaks;
}

function requiredArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new AnnualPeaksError("Annual peaks need lists");
  }
  return value;
}

function optionalDate(value: unknown): string | null {
  if (value === null) {
    return null;
  }
  return requiredDate(value);
}

function requiredDate(value: unknown): string {
  if (typeof value !== "string" || !isCalendarDate(value)) {
    throw new AnnualPeaksError("A peak date must be a calendar date");
  }
  return value;
}

function requiredBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new AnnualPeaksError(`${label} must be true or false`);
  }
  return value;
}

function requiredInt(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new AnnualPeaksError(`${label} must be an integer`);
  }
  return value;
}

function requiredRecord(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new AnnualPeaksError("Annual peaks must be an object");
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
