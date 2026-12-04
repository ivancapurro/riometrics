import type { ChartTrend } from "./series-chart-geometry";
import type { ForecastPoint, ForecastRun } from "./types";

export type ForecastBandInput = {
  run: ForecastRun;
  today: string;
  stationName: string;
};

export function buildChartTrend(input: ForecastBandInput): ChartTrend | null {
  const upcoming = input.run.points.filter((point) => point.date >= input.today);
  if (upcoming.length === 0) {
    return null;
  }
  return {
    todayDate: input.today,
    points: [...anchorBeforeToday(input.run.points, input.today), ...upcoming],
  };
}

/** The last forecast day before today, so the trend reaches Hoy instead of starting after it. */
function anchorBeforeToday(points: readonly ForecastPoint[], today: string): ForecastPoint[] {
  return points.filter((point) => point.date < today).slice(-1);
}

export function trendDomainEnd(domainEnd: string, trend: ChartTrend | null): string {
  const last = lastTrendPoint(trend);
  if (last === undefined || last.date <= domainEnd) {
    return domainEnd;
  }
  return last.date;
}

function lastTrendPoint(trend: ChartTrend | null): ChartTrend["points"][number] | undefined {
  if (trend === null) {
    return undefined;
  }
  return trend.points[trend.points.length - 1];
}
