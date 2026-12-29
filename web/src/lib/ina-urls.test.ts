import { describe, expect, test } from "vitest";

import { INA_ORIGIN } from "./constants";
import { InaUrlError } from "./errors";
import {
  assertHttpsUrl,
  calibradosUrl,
  seriesDayUrl,
  seriesHistoryUrl,
  seriesObservationsUrl,
  seriesPastDayUrl,
} from "./ina-urls";

const PASO_SERIES_ID = 18;
const CORRIENTES_STATION_ID = 19;
const PASO_OBSERVATIONS_PATH = "/a5/obs/puntual/series/18/observaciones";

describe("seriesObservationsUrl", () => {
  test("asks INA for the last 90 ART days of the city's series over https", () => {
    const url = new URL(
      seriesObservationsUrl(PASO_SERIES_ID, new Date("2026-10-22T18:00:00.000Z")),
    );

    expect(url.origin).toBe(INA_ORIGIN);
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe(PASO_OBSERVATIONS_PATH);
    expect(url.searchParams.get("timestart")).toBe("2026-07-24");
    expect(url.searchParams.get("timeend")).toBe("2026-10-22");
  });

  test("the window ends on the ART date, which changes at 03:00 UTC", () => {
    const beforeMidnight = new URL(
      seriesObservationsUrl(PASO_SERIES_ID, new Date("2026-10-23T02:59:00.000Z")),
    );
    const afterMidnight = new URL(
      seriesObservationsUrl(PASO_SERIES_ID, new Date("2026-10-23T03:00:00.000Z")),
    );

    expect(beforeMidnight.searchParams.get("timeend")).toBe("2026-10-22");
    expect(beforeMidnight.searchParams.get("timestart")).toBe("2026-07-24");
    expect(afterMidnight.searchParams.get("timeend")).toBe("2026-10-23");
    expect(afterMidnight.searchParams.get("timestart")).toBe("2026-07-25");
  });

  test("a series id goes into the observations path", () => {
    const url = new URL(seriesObservationsUrl(57, new Date("2026-10-22T18:00:00.000Z")));

    expect(url.pathname).toBe("/a5/obs/puntual/series/57/observaciones");
  });

  test("rejects an http INA URL", () => {
    expect(() => assertHttpsUrl(new URL("http://alerta.ina.gob.ar/"))).toThrow(InaUrlError);
  });
});

describe("seriesHistoryUrl", () => {
  test("asks INA for 365 ART days over https", () => {
    const url = new URL(seriesHistoryUrl(PASO_SERIES_ID, new Date("2026-10-22T18:00:00.000Z")));

    expect(url.origin).toBe(INA_ORIGIN);
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe(PASO_OBSERVATIONS_PATH);
    expect(url.searchParams.get("timestart")).toBe("2025-10-22");
    expect(url.searchParams.get("timeend")).toBe("2026-10-22");
  });

  test("the history window ends on the ART date across midnight UTC", () => {
    const url = new URL(seriesHistoryUrl(PASO_SERIES_ID, new Date("2026-10-23T02:30:00.000Z")));

    expect(url.searchParams.get("timeend")).toBe("2026-10-22");
    expect(url.searchParams.get("timestart")).toBe("2025-10-22");
  });
});

describe("seriesPastDayUrl", () => {
  test("asks INA from the day before the selectable window through today", () => {
    const url = new URL(seriesPastDayUrl(PASO_SERIES_ID, new Date("2026-11-09T18:00:00.000Z")));

    expect(url.origin).toBe(INA_ORIGIN);
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe(PASO_OBSERVATIONS_PATH);
    expect(url.searchParams.get("timestart")).toBe("2026-10-09");
    expect(url.searchParams.get("timeend")).toBe("2026-11-09");
  });

  test("the past-day window ends on the ART date, which changes at 03:00 UTC", () => {
    const beforeMidnight = new URL(
      seriesPastDayUrl(PASO_SERIES_ID, new Date("2026-11-10T02:59:00.000Z")),
    );
    const afterMidnight = new URL(
      seriesPastDayUrl(PASO_SERIES_ID, new Date("2026-11-10T03:00:00.000Z")),
    );

    expect(beforeMidnight.searchParams.get("timeend")).toBe("2026-11-09");
    expect(beforeMidnight.searchParams.get("timestart")).toBe("2026-10-09");
    expect(afterMidnight.searchParams.get("timeend")).toBe("2026-11-10");
    expect(afterMidnight.searchParams.get("timestart")).toBe("2026-10-10");
  });
});

describe("seriesDayUrl", () => {
  test("asks INA for the whole ART day, from its first to its last second", () => {
    const url = new URL(seriesDayUrl(PASO_SERIES_ID, "1983-06-21"));

    expect(url.origin).toBe(INA_ORIGIN);
    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe(PASO_OBSERVATIONS_PATH);
    expect(url.searchParams.get("timestart")).toBe("1983-06-21T00:00:00-03:00");
    expect(url.searchParams.get("timeend")).toBe("1983-06-21T23:59:59-03:00");
  });
});

describe("calibradosUrl", () => {
  test("keeps the Corrientes URL the app already used for the Paraná trend", () => {
    expect(calibradosUrl(CORRIENTES_STATION_ID)).toBe(
      "https://alerta.ina.gob.ar/a5/sim/calibrados?estacion_id=19&var_id=2&includeCorr=true",
    );
  });

  test("asks for the station's own forecast over https", () => {
    const url = new URL(calibradosUrl(57));

    expect(url.protocol).toBe("https:");
    expect(url.pathname).toBe("/a5/sim/calibrados");
    expect(url.searchParams.get("estacion_id")).toBe("57");
  });
});
