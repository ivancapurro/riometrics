import { describe, expect, test } from "vitest";

import { SERIES_18_ORIGIN } from "./constants";
import { InaUrlError } from "./errors";
import {
  assertHttpsUrl,
  series18HistoryObservationsUrl,
  series18ObservationsUrl,
} from "./series18-url";

describe("series18ObservationsUrl", () => {
  test("asks INA for the last 90 ART days over https", () => {
    const url = new URL(series18ObservationsUrl(new Date("2026-10-22T18:00:00.000Z")));

    expect(url.origin).toBe(SERIES_18_ORIGIN);
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe("/a5/obs/puntual/series/18/observaciones");
    expect(url.searchParams.get("timestart")).toBe("2026-07-24");
    expect(url.searchParams.get("timeend")).toBe("2026-10-22");
  });

  test("the window ends on the ART date, which changes at 03:00 UTC", () => {
    const beforeMidnight = new URL(series18ObservationsUrl(new Date("2026-10-23T02:59:00.000Z")));
    const afterMidnight = new URL(series18ObservationsUrl(new Date("2026-10-23T03:00:00.000Z")));

    expect(beforeMidnight.searchParams.get("timeend")).toBe("2026-10-22");
    expect(beforeMidnight.searchParams.get("timestart")).toBe("2026-07-24");
    expect(afterMidnight.searchParams.get("timeend")).toBe("2026-10-23");
    expect(afterMidnight.searchParams.get("timestart")).toBe("2026-07-25");
  });

  test("rejects an http INA URL", () => {
    expect(() => assertHttpsUrl(new URL("http://alerta.ina.gob.ar/"))).toThrow(InaUrlError);
  });
});

describe("series18HistoryObservationsUrl", () => {
  test("asks INA for 365 ART days over https", () => {
    const url = new URL(series18HistoryObservationsUrl(new Date("2026-10-22T18:00:00.000Z")));

    expect(url.origin).toBe(SERIES_18_ORIGIN);
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe("/a5/obs/puntual/series/18/observaciones");
    expect(url.searchParams.get("timestart")).toBe("2025-10-22");
    expect(url.searchParams.get("timeend")).toBe("2026-10-22");
  });

  test("the history window ends on the ART date across midnight UTC", () => {
    const url = new URL(series18HistoryObservationsUrl(new Date("2026-10-23T02:30:00.000Z")));

    expect(url.searchParams.get("timeend")).toBe("2026-10-22");
    expect(url.searchParams.get("timestart")).toBe("2025-10-22");
  });
});
