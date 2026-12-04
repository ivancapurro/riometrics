import { describe, expect, test } from "vitest";

import { forecastRun } from "../test/builders";
import { buildChartTrend, trendDomainEnd } from "./forecast-band";

const TODAY = "2026-11-03";
const TWO_DAYS_BEFORE_TODAY = "2026-11-01";
const DAY_BEFORE_TODAY = "2026-11-02";
const LAST_POINT_DATE = "2026-11-10";
const STATION = "Corrientes";
const OUTLOOK_POINT = { lowerCm: 400, meanCm: 450, upperCm: 500 };

describe("buildChartTrend", () => {
  test("starts at the last forecast day before today and keeps every day from today on", () => {
    const trend = buildChartTrend({
      run: forecastRun({
        points: [
          { date: TWO_DAYS_BEFORE_TODAY, ...OUTLOOK_POINT },
          { date: DAY_BEFORE_TODAY, ...OUTLOOK_POINT },
          { date: TODAY, ...OUTLOOK_POINT },
          { date: LAST_POINT_DATE, ...OUTLOOK_POINT },
        ],
      }),
      today: TODAY,
      stationName: STATION,
    });

    expect(trend?.points.map((point) => point.date)).toEqual([
      DAY_BEFORE_TODAY,
      TODAY,
      LAST_POINT_DATE,
    ]);
    expect(trend?.todayDate).toBe(TODAY);
  });

  test("no forecast day from today on means no trend, so the chart stays as it is", () => {
    const trend = buildChartTrend({
      run: forecastRun({ points: [{ date: DAY_BEFORE_TODAY, ...OUTLOOK_POINT }] }),
      today: TODAY,
      stationName: STATION,
    });

    expect(trend).toBeNull();
  });
});

describe("trendDomainEnd", () => {
  test("the x axis reaches the last trend day", () => {
    const trend = buildChartTrend({ run: forecastRun(), today: TODAY, stationName: STATION });

    expect(trendDomainEnd(TODAY, trend)).toBe(LAST_POINT_DATE);
  });

  test("without a trend the x axis ends today", () => {
    expect(trendDomainEnd(TODAY, null)).toBe(TODAY);
  });
});
