import { formatDayMonth } from "./calendar-date";
import { ALERT_LEVEL_LABEL, EVACUATION_LEVEL_LABEL, PREFECTURA_SOURCE } from "./constants";
import type { CurrentReadingState } from "./current-reading";
import { formatHeightMeters } from "./height-centimeters";
import type { HistoryExtreme, HistoryExtremes, HistoryPoint } from "./history-series";
import { formatNumberUnit } from "./number-unit";
import { riverStatus } from "./river-status";
import { siglaLabel } from "./siglas";
import type { City, CityLevels } from "./types";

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

export function formatHistoryPoint(point: HistoryPoint, levels: CityLevels | null): string {
  const height = formatHeightMeters(point.centimeters);
  const base = `${formatDayMonth(point.date)}: ${height}`;
  const status = riverStatus(point.centimeters, levels);
  return status === null ? base : `${base} (${status.label})`;
}

export function historyLevelMarks(levels: CityLevels | null): readonly HistoryLevelMark[] {
  if (levels === null) {
    return [];
  }
  return [
    levelMark(ALERT_LEVEL_LABEL, levels.alertCm),
    levelMark(EVACUATION_LEVEL_LABEL, levels.evacuationCm),
  ];
}

export function formatHistorySource(city: City): string {
  return `Fuente: ${siglaLabel("INA")}, escala ${city.name} (serie ${city.seriesId}).`;
}

export function formatHistorySourceWithPrefectura(city: City): string {
  return `Fuente: ${siglaLabel("INA")}, escala ${city.name} (serie ${city.seriesId}); última lectura: ${PREFECTURA_SOURCE}.`;
}

/** Names Prefectura too when the page's current reading comes from there. */
export function formatCurrentSource(city: City, current: CurrentReadingState): string {
  if (current.kind === "reading" && current.source === "prefectura") {
    return formatHistorySourceWithPrefectura(city);
  }
  return formatHistorySource(city);
}

function extremeClause(name: string, extreme: HistoryExtreme): string {
  const height = formatHeightMeters(extreme.centimeters);
  const day = formatDayMonth(extreme.date);
  return `${name} ${height} el ${day}`;
}

function levelMark(name: string, centimeters: number): HistoryLevelMark {
  return { value: centimeters, label: `${name} ${formatHeightMeters(centimeters)}` };
}
