import { artCalendarDate } from "./art-time.js";
import { shiftCalendarDate } from "./calendar-date.js";
import {
  INA_ORIGIN,
  INA_SERIES_PATH,
  OBSERVATIONS_LOOKBACK_DAYS,
  PASO_SERIES_ID,
} from "./constants.js";
import { InaUrlError } from "./errors.js";

export function pasoObservationsUrl(now: Date): string {
  const timeend = artCalendarDate(now);
  const timestart = shiftCalendarDate(timeend, -OBSERVATIONS_LOOKBACK_DAYS);
  const url = new URL(`${INA_SERIES_PATH}/${PASO_SERIES_ID}/observaciones`, INA_ORIGIN);
  url.searchParams.set("timestart", timestart);
  url.searchParams.set("timeend", timeend);
  assertHttps(url);
  return url.toString();
}

function assertHttps(url: URL): void {
  if (url.protocol !== "https:") {
    throw new InaUrlError("INA URL must use https");
  }
}
