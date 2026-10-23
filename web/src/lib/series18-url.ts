import { artCalendarDate } from "./art-time";
import { shiftCalendarDate } from "./calendar-date";
import {
  SERIES_18_LOOKBACK_DAYS,
  SERIES_18_OBSERVATIONS_PATH,
  SERIES_18_ORIGIN,
} from "./constants";
import { InaUrlError } from "./errors";

export function series18ObservationsUrl(now: Date): string {
  const range = lookback(now);
  const url = new URL(SERIES_18_OBSERVATIONS_PATH, SERIES_18_ORIGIN);
  url.searchParams.set("timestart", range.timestart);
  url.searchParams.set("timeend", range.timeend);
  assertHttpsUrl(url);
  return url.toString();
}

export function assertHttpsUrl(url: URL): void {
  if (url.protocol !== "https:") {
    throw new InaUrlError(`INA URL must use https (was ${url.protocol})`);
  }
}

function lookback(now: Date): { timestart: string; timeend: string } {
  const timeend = artCalendarDate(now);
  const timestart = shiftCalendarDate(timeend, -SERIES_18_LOOKBACK_DAYS);
  return { timestart, timeend };
}
