import { artCalendarDate, formatArtStamp } from "./art-time";
import { formatDayMonth } from "./calendar-date";
import {
  CENTIMETERS_PER_METER,
  MS_PER_HOUR,
  PREFECTURA_HISTORY_GAP_HOURS,
  type PrefecturaHistoryDays,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import type { PrefecturaHistoryLevels, PrefecturaHistoryPoint } from "./prefectura-history";

const DEFAULT_WIDTH = 328;
const MIN_WIDTH = 288;
const MAX_WIDTH = 640;
const HEIGHT_RATIO = 0.62;
const MIN_HEIGHT = 180;
const MAX_HEIGHT = 260;
const PAD_TOP = 14;
const PAD_BOTTOM = 24;
export const PLOT_PAD_LEFT = 34;
export const PLOT_PAD_RIGHT = 10;
const Y_PADDING_RATIO = 0.12;
const Y_MIN_PAD_CM = 20;
const HOURS_PER_DAY = 24;
const MAX_GAP_MS = PREFECTURA_HISTORY_GAP_HOURS * MS_PER_HOUR;

export type PrefecturaPlotPoint = {
  x: number;
  y: number;
  observedAt: Date;
  centimeters: number;
  titleText: string;
};

export type PrefecturaPlotSegment = {
  pointsAttr: string;
};

export type PrefecturaPlotLevel = {
  kind: "alert" | "evacuation";
  label: string;
  y: number;
};

export type PrefecturaPlotTick = {
  x: number;
  label: string;
  anchor: "middle" | "end";
};

export type PrefecturaPlotYMark = {
  y: number;
  label: string;
};

export type PrefecturaPlot = {
  width: number;
  height: number;
  points: readonly PrefecturaPlotPoint[];
  segments: readonly PrefecturaPlotSegment[];
  levels: readonly PrefecturaPlotLevel[];
  xTicks: readonly PrefecturaPlotTick[];
  yMarks: readonly PrefecturaPlotYMark[];
};

export type BuildPrefecturaPlotInput = {
  points: readonly PrefecturaHistoryPoint[];
  levels: PrefecturaHistoryLevels;
  days: PrefecturaHistoryDays;
  now: Date;
  width?: number;
};

function clampWidth(rawWidth: number | undefined): number {
  const width = rawWidth ?? DEFAULT_WIDTH;
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(width)));
}

function computeHeight(width: number): number {
  return Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.round(width * HEIGHT_RATIO)));
}

function computeYRange(
  points: readonly PrefecturaHistoryPoint[],
  levels: PrefecturaHistoryLevels,
): { minCm: number; maxCm: number } {
  const values = points.map((p) => p.centimeters);
  if (levels.alertCm !== null) {
    values.push(levels.alertCm);
  }
  if (levels.evacuationCm !== null) {
    values.push(levels.evacuationCm);
  }
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(rawMax - rawMin, Y_MIN_PAD_CM);
  const pad = Math.max(Y_MIN_PAD_CM, Math.round(span * Y_PADDING_RATIO));
  return { minCm: rawMin - pad, maxCm: rawMax + pad };
}

function buildSegments(plotPoints: readonly PrefecturaPlotPoint[]): PrefecturaPlotSegment[] {
  const groups: PrefecturaPlotPoint[][] = [];
  for (const point of plotPoints) {
    const currentGroup = groups[groups.length - 1];
    const previous = currentGroup?.[currentGroup.length - 1];
    if (previous && point.observedAt.getTime() - previous.observedAt.getTime() <= MAX_GAP_MS) {
      currentGroup.push(point);
    } else {
      groups.push([point]);
    }
  }
  return groups.map((group) => ({
    pointsAttr: group.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
  }));
}

function buildXTicks(
  startMs: number,
  endMs: number,
  toX: (ms: number) => number,
): PrefecturaPlotTick[] {
  const tickCount = 4;
  const ticks: PrefecturaPlotTick[] = [];
  for (let i = 0; i <= tickCount; i += 1) {
    const ratio = i / tickCount;
    const ms = startMs + (endMs - startMs) * ratio;
    ticks.push({
      x: toX(ms),
      label: formatDayMonth(artCalendarDate(new Date(ms))),
      anchor: i === tickCount ? "end" : "middle",
    });
  }
  return ticks;
}

function buildYMarks(
  minCm: number,
  maxCm: number,
  toY: (cm: number) => number,
): PrefecturaPlotYMark[] {
  const midCm = (minCm + maxCm) / 2;
  return [minCm, midCm, maxCm].map((cm) => ({
    y: toY(cm),
    label: `${(cm / CENTIMETERS_PER_METER).toFixed(1).replace(".", ",")} m`,
  }));
}

function buildPlotPoints(
  points: readonly PrefecturaHistoryPoint[],
  toX: (ms: number) => number,
  toY: (cm: number) => number,
): PrefecturaPlotPoint[] {
  return points.map((point) => ({
    x: toX(point.observedAt.getTime()),
    y: toY(point.centimeters),
    observedAt: point.observedAt,
    centimeters: point.centimeters,
    titleText: `${formatHeightMeters(point.centimeters)} · ${formatArtStamp(point.observedAt)} (ART)`,
  }));
}

function buildPlotLevels(
  levels: PrefecturaHistoryLevels,
  toY: (cm: number) => number,
): PrefecturaPlotLevel[] {
  const result: PrefecturaPlotLevel[] = [];
  if (levels.alertCm !== null) {
    result.push({
      kind: "alert",
      label: `Alerta ${formatHeightMeters(levels.alertCm)}`,
      y: toY(levels.alertCm),
    });
  }
  if (levels.evacuationCm !== null) {
    result.push({
      kind: "evacuation",
      label: `Evacuación ${formatHeightMeters(levels.evacuationCm)}`,
      y: toY(levels.evacuationCm),
    });
  }
  return result;
}

export function buildPrefecturaPlot(input: BuildPrefecturaPlotInput): PrefecturaPlot {
  const width = clampWidth(input.width);
  const height = computeHeight(width);
  const plotWidth = width - PLOT_PAD_LEFT - PLOT_PAD_RIGHT;
  const plotHeight = height - PAD_TOP - PAD_BOTTOM;

  const endMs = input.now.getTime();
  const startMs = endMs - input.days * HOURS_PER_DAY * MS_PER_HOUR;
  const timeSpan = Math.max(1, endMs - startMs);
  const toX = (ms: number) => PLOT_PAD_LEFT + ((ms - startMs) / timeSpan) * plotWidth;

  const { minCm, maxCm } = computeYRange(input.points, input.levels);
  const cmSpan = Math.max(1, maxCm - minCm);
  const toY = (cm: number) => PAD_TOP + (1 - (cm - minCm) / cmSpan) * plotHeight;

  const plotPoints = buildPlotPoints(input.points, toX, toY);

  return {
    width,
    height,
    points: plotPoints,
    segments: buildSegments(plotPoints),
    levels: buildPlotLevels(input.levels, toY),
    xTicks: buildXTicks(startMs, endMs, toX),
    yMarks: buildYMarks(minCm, maxCm, toY),
  };
}
