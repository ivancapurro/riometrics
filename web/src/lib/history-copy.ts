import { formatDayMonth } from "./calendar-date";
import { ALERT_HEIGHT_CM, EVACUATION_HEIGHT_CM } from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import type { HistoryExtreme, HistoryExtremes, HistoryPoint } from "./history-series";
import { formatNumberUnit } from "./number-unit";
import { riverStatus } from "./river-status";

export type HistoryLevelMark = {
  value: number;
  label: string;
};

export function formatHistoryPeriodLabel(days: number): string {
  return formatNumberUnit(days, "días");
}

export function formatHistorySummary(extremes: HistoryExtremes): string {
  const maximum = extremeClause("máximo", extremes.maximum);
  const minimum = extremeClause("mínimo", extremes.minimum);
  return `En este período: ${maximum}; ${minimum}.`;
}

export function formatHistoryPoint(point: HistoryPoint): string {
  const height = formatHeightMeters(point.centimeters);
  const status = riverStatus(point.centimeters);
  return `${formatDayMonth(point.date)}: ${height} (${status})`;
}

export function historyLevelMarks(): readonly HistoryLevelMark[] {
  return [levelMark("Alerta", ALERT_HEIGHT_CM), levelMark("Evacuación", EVACUATION_HEIGHT_CM)];
}

function extremeClause(name: string, extreme: HistoryExtreme): string {
  const height = formatHeightMeters(extreme.centimeters);
  const day = formatDayMonth(extreme.date);
  return `${name} ${height} el ${day}`;
}

function levelMark(name: string, centimeters: number): HistoryLevelMark {
  return { value: centimeters, label: `${name} ${formatHeightMeters(centimeters)}` };
}
