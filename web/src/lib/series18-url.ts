import { artCalendarDate } from "./art-time";
import { shiftCalendarDate } from "./calendar-date";
import {
  HISTORY_LOOKBACK_DAYS,
  SERIES_18_LOOKBACK_DAYS,
  SERIES_18_OBSERVATIONS_PATH,
  SERIES_18_ORIGIN,
} from "./constants";
import { InaUrlError } from "./errors";

export function series18ObservationsUrl(now: Date): string {
  return series18RangeUrl(now, SERIES_18_LOOKBACK_DAYS);
}

export function series18HistoryObservationsUrl(now: Date): string {
  return series18RangeUrl(now, HISTORY_LOOKBACK_DAYS);
}

function series18RangeUrl(now: Date, lookbackDays: number): string {
  const timeend = artCalendarDate(now);
  const timestart = shiftCalendarDate(timeend, -lookbackDays);
  const url = new URL(SERIES_18_OBSERVATIONS_PATH, SERIES_18_ORIGIN);
  url.searchParams.set("timestart", timestart);
  url.searchParams.set("timeend", timeend);
  assertHttpsUrl(url);
  return url.toString();
}

export function assertHttpsUrl(url: URL): void {
  if (url.protocol !== "https:") {
    throw new InaUrlError(`INA URL must use https (was ${url.protocol})`);
  }
}
