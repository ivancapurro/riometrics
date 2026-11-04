import { formatDayMonth } from "./calendar-date";
import { TREND_NOTE_LEAD } from "./constants";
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
    label: trendChartLabel(input.stationName, input.run.issuedDate),
  };
}

/** The last forecast day before today, so the trend reaches Hoy instead of starting after it. */
function anchorBeforeToday(points: readonly ForecastPoint[], today: string): ForecastPoint[] {
  return points.filter((point) => point.date < today).slice(-1);
}

export function trendChartLabel(stationName: string, issuedDate: string): string {
  return `${TREND_NOTE_LEAD} ${stationName}, publicada el ${formatDayMonth(issuedDate)}`;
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
