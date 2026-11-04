import { describe, expect, test } from "vitest";

import { readNovember3ForecastFixture } from "../test/builders";
import { buildChartTrend } from "./forecast-band";
import { parseTabpronoCentral } from "./forecast-tabprono";
import { buildSeriesPlot, type ChartDatum, type ChartTrend } from "./series-chart-geometry";

const ISSUED_DATE = "2026-11-03";
const TODAY = "2026-11-04";
const OBSERVED_DOMAIN_START = "2026-10-06";
const STATION = "Corrientes";
const OBSERVED_LAST_TWO_DAYS: ChartDatum[] = [
  { date: ISSUED_DATE, value: 727 },
  { date: TODAY, value: 722 },
];
const Y_FLOOR_CM = 700;

describe("the 03/11 Corrientes forecast, as INA publishes it", () => {
  test("keeps its own dates: the emission day, then +7 and +14", () => {
    const run = parseTabpronoCentral(readNovember3ForecastFixture());

    expect(run.issuedDate).toBe(ISSUED_DATE);
    expect(run.points.map((point) => point.date)).toEqual([
      "2026-11-03",
      "2026-11-10",
      "2026-11-17",
    ]);
  });

  test("the trend starts on or before the last observed reading, so there is no gap to Hoy", () => {
    const trend = trendFromFixture();

    const firstDate = trend?.points[0]?.date;
    expect(firstDate !== undefined && firstDate <= TODAY).toBe(true);
  });

  test("the drawn trend starts at or left of the Hoy reading", () => {
    const plot = plotWithTrend(trendFromFixture());

    const trendStartX = plot.trend?.center[0]?.x;
    const hoyX = plot.latest?.x;
    expect(trendStartX !== undefined && hoyX !== undefined && trendStartX <= hoyX).toBe(true);
  });
});

function trendFromFixture(): ChartTrend | null {
  const run = parseTabpronoCentral(readNovember3ForecastFixture());
  return buildChartTrend({ run, today: TODAY, stationName: STATION });
}

function plotWithTrend(trend: ChartTrend | null) {
  return buildSeriesPlot({
    points: OBSERVED_LAST_TWO_DAYS,
    levels: [],
    yMaxAtLeast: Y_FLOOR_CM,
    domainStart: OBSERVED_DOMAIN_START,
    domainEnd: TODAY,
    trend: trend ?? undefined,
  });
}
