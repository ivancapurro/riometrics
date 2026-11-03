import { formatDayMonth } from "./calendar-date";
import { TREND_CHART_LABEL_LEAD } from "./constants";
import type { ForecastRun } from "./forecast19";
import type { ChartTrend } from "./series-chart-geometry";

export type ForecastBandInput = {
  run: ForecastRun;
  today: string;
};

export function buildChartTrend(input: ForecastBandInput): ChartTrend | null {
  const points = input.run.points.filter((point) => point.date >= input.today);
  if (points.length === 0) {
    return null;
  }
  return {
    todayDate: input.today,
    points,
    label: trendChartLabel(input.run.issuedDate),
  };
}

export function trendChartLabel(issuedDate: string): string {
  return `${TREND_CHART_LABEL_LEAD} ${formatDayMonth(issuedDate)}`;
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
