import { artCalendarDate } from "./art-time";
import { shiftCalendarDate } from "./calendar-date";
import {
  HISTORY_LOOKBACK_DAYS,
  INA_CALIBRADOS_PATH,
  INA_CALIBRADOS_VARIABLE_ID,
  INA_ORIGIN,
  INA_SERIES_PATH,
  OBSERVATIONS_LOOKBACK_DAYS,
  PAST_DAY_FETCH_EXTRA_DAYS,
  PAST_DAY_LOOKBACK_DAYS,
} from "./constants";
import { InaUrlError } from "./errors";

export function seriesObservationsUrl(seriesId: number, now: Date): string {
  return seriesRangeUrl(seriesId, now, OBSERVATIONS_LOOKBACK_DAYS);
}

export function seriesHistoryUrl(seriesId: number, now: Date): string {
  return seriesRangeUrl(seriesId, now, HISTORY_LOOKBACK_DAYS);
}

export function seriesPastDayUrl(seriesId: number, now: Date): string {
  return seriesRangeUrl(seriesId, now, PAST_DAY_LOOKBACK_DAYS + PAST_DAY_FETCH_EXTRA_DAYS);
}

export function seriesDayUrl(seriesId: number, calendarDate: string): string {
  const url = new URL(`${INA_SERIES_PATH}/${seriesId}/observaciones`, INA_ORIGIN);
  url.searchParams.set("timestart", calendarDate);
  url.searchParams.set("timeend", calendarDate);
  assertHttpsUrl(url);
  return url.toString();
}

export function calibradosUrl(stationId: number): string {
  const url = new URL(INA_CALIBRADOS_PATH, INA_ORIGIN);
  url.searchParams.set("estacion_id", String(stationId));
  url.searchParams.set("var_id", String(INA_CALIBRADOS_VARIABLE_ID));
  url.searchParams.set("includeCorr", "true");
  assertHttpsUrl(url);
  return url.toString();
}

function seriesRangeUrl(seriesId: number, now: Date, lookbackDays: number): string {
  const timeend = artCalendarDate(now);
  const timestart = shiftCalendarDate(timeend, -lookbackDays);
  const url = new URL(`${INA_SERIES_PATH}/${seriesId}/observaciones`, INA_ORIGIN);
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
