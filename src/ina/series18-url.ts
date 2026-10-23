import { isRealCalendarDate } from "./calendar-date.ts";
import { InaRequestError } from "./errors.ts";
import type { InaDateRange } from "./types.ts";

export const SERIES_18_OBSERVATIONS_URL =
  "https://alerta.ina.gob.ar/a5/obs/puntual/series/18/observaciones";
export const INA_USER_AGENT = "riometrics (github.com/ivancapurro/riometrics)";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function series18ObservationsUrl(range: InaDateRange): string {
  assertDateOnly(range.timestart, "timestart");
  assertDateOnly(range.timeend, "timeend");
  if (range.timestart > range.timeend) {
    throw new InaRequestError("INA timestart must be on or before timeend");
  }
  return series18Url(range);
}

export function series18Url(range: InaDateRange): string {
  const url = new URL(SERIES_18_OBSERVATIONS_URL);
  url.searchParams.set("timestart", range.timestart);
  url.searchParams.set("timeend", range.timeend);
  return url.toString();
}

function assertDateOnly(value: string, label: "timestart" | "timeend"): void {
  if (!DATE_ONLY.test(value)) {
    throw new InaRequestError(`INA ${label} must be YYYY-MM-DD`);
  }
  if (!isRealCalendarDate(value)) {
    throw new InaRequestError(`INA ${label} must be a real calendar date`);
  }
}
