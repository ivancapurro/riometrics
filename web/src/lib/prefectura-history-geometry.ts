import { artCalendarDate, formatArtClock, formatArtStamp } from "./art-time";
import { formatDayMonth } from "./calendar-date";
import {
  CENTIMETERS_PER_METER,
  MS_PER_HOUR,
  PREFECTURA_HISTORY_GAP_HOURS,
  type PrefecturaHistoryDays,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import type { PrefecturaHistoryLevels, PrefecturaHistoryPoint } from "./prefectura-history";
import { LEVEL_LABEL_CHAR_EM } from "./series-chart-geometry";

const DEFAULT_WIDTH = 328;
const MIN_WIDTH = 288;
const MAX_WIDTH = 640;
const HEIGHT_RATIO = 0.62;
const MIN_HEIGHT = 180;
const MAX_HEIGHT = 260;
const PAD_TOP = 20;
const PAD_BOTTOM = 24;
export const PLOT_PAD_LEFT = 46;
/** CSS pixels. Large enough that a 9 keeps its tail when a wide chart is scaled down. */
export const PREFECTURA_AXIS_FONT_SIZE = 16;
/** Smaller than the axis: a wider label margin would make the time ticks overlap on a phone. */
export const PREFECTURA_LEVEL_FONT_SIZE = 11;
const LEVEL_LABEL_MIN_GAP = 14;
const PLOT_PAD_RIGHT = 10;
const LEVEL_LABEL_AIR = 6;
const LEVEL_LABEL_TEXT_SHIFT = 4;
const Y_PADDING_RATIO = 0.12;
const Y_MIN_PAD_CM = 20;
const HOURS_PER_DAY = 24;
const DAY_MS = HOURS_PER_DAY * MS_PER_HOUR;
const CLOCK_ONLY_MAX_SPAN_MS = 2 * DAY_MS;
const SHORT_SPAN_TICK_INTERVALS = 2;
const LONG_SPAN_TICK_INTERVALS = 4;
const TICK_LABEL_GAP_PX = 8;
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
  x: number;
  y: number;
  labelY: number;
};

export type PrefecturaPlotTick = {
  x: number;
  label: string;
  anchor: "start" | "middle" | "end";
};

export type PrefecturaPlotYMark = {
  y: number;
  label: string;
};

export type PrefecturaPlot = {
  width: number;
  height: number;
  plotRight: number;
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
  /** CSS pixels the page gives the chart. A room shorter than the usual height is ignored. */
  room?: number;
};

function clampWidth(rawWidth: number | undefined): number {
  const width = rawWidth ?? DEFAULT_WIDTH;
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(width)));
}

function computeHeight(width: number, room: number | undefined): number {
  const usual = Math.max(MIN_HEIGHT, Math.min(MAX_HEIGHT, Math.round(width * HEIGHT_RATIO)));
  return Math.max(usual, Math.round(room ?? 0));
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
  if (values.length === 0) {
    return { minCm: 0, maxCm: CENTIMETERS_PER_METER };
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

function tickAnchor(index: number, lastIndex: number): PrefecturaPlotTick["anchor"] {
  if (index === 0) {
    return "start";
  }
  return index === lastIndex ? "end" : "middle";
}

function estimateTickBounds(tick: PrefecturaPlotTick): { left: number; right: number } {
  const width = tick.label.length * PREFECTURA_AXIS_FONT_SIZE * LEVEL_LABEL_CHAR_EM;
  if (tick.anchor === "start") {
    return { left: tick.x, right: tick.x + width };
  }
  if (tick.anchor === "end") {
    return { left: tick.x - width, right: tick.x };
  }
  return { left: tick.x - width / 2, right: tick.x + width / 2 };
}

function ticksOverlap(leftTick: PrefecturaPlotTick, rightTick: PrefecturaPlotTick): boolean {
  return (
    estimateTickBounds(leftTick).right + TICK_LABEL_GAP_PX >= estimateTickBounds(rightTick).left
  );
}

function dropOverlappingTicks(ticks: readonly PrefecturaPlotTick[]): PrefecturaPlotTick[] {
  const start = ticks[0];
  const end = ticks[ticks.length - 1];
  if (!start || !end || start === end) {
    return [...ticks];
  }
  const kept: PrefecturaPlotTick[] = [start];
  for (const tick of ticks.slice(1, -1)) {
    const previous = kept[kept.length - 1];
    if (previous && !ticksOverlap(previous, tick) && !ticksOverlap(tick, end)) {
      kept.push(tick);
    }
  }
  kept.push(end);
  return kept;
}

function buildXTicks(
  startMs: number,
  endMs: number,
  toX: (ms: number) => number,
): PrefecturaPlotTick[] {
  const spanMs = endMs - startMs;
  const dateOnly = spanMs / LONG_SPAN_TICK_INTERVALS >= DAY_MS;
  const intervals = dateOnly ? LONG_SPAN_TICK_INTERVALS : SHORT_SPAN_TICK_INTERVALS;
  const isMiddleClockUnambiguous = spanMs < CLOCK_ONLY_MAX_SPAN_MS;
  const ticks = Array.from({ length: intervals + 1 }, (_, i) => {
    const ms = startMs + (spanMs * i) / intervals;
    const date = new Date(ms);
    const isEndpoint = i === 0 || i === intervals;
    const label = dateOnly
      ? formatDayMonth(artCalendarDate(date))
      : !isEndpoint && isMiddleClockUnambiguous
        ? formatArtClock(date)
        : formatArtStamp(date);
    return {
      x: toX(ms),
      label,
      anchor: tickAnchor(i, intervals),
    };
  });
  return dropOverlappingTicks(ticks);
}

function buildYMarks(
  minCm: number,
  maxCm: number,
  toY: (cm: number) => number,
): PrefecturaPlotYMark[] {
  const midCm = (minCm + maxCm) / 2;
  return [minCm, midCm, maxCm].map((cm) => ({
    y: toY(cm),
    label: formatAxisMeters(cm),
  }));
}

function formatAxisMeters(cm: number): string {
  return `${(cm / CENTIMETERS_PER_METER).toFixed(1).replace(".", ",")} m`;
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

type LevelEntry = {
  kind: "alert" | "evacuation";
  label: string;
  cm: number;
};

function levelEntries(levels: PrefecturaHistoryLevels): LevelEntry[] {
  const entries: LevelEntry[] = [];
  if (levels.alertCm !== null) {
    entries.push({
      kind: "alert",
      label: `Alerta ${formatHeightMeters(levels.alertCm)}`,
      cm: levels.alertCm,
    });
  }
  if (levels.evacuationCm !== null) {
    entries.push({
      kind: "evacuation",
      label: `Evacuación ${formatHeightMeters(levels.evacuationCm)}`,
      cm: levels.evacuationCm,
    });
  }
  return entries;
}

function rightPaddingForLevels(entries: readonly LevelEntry[]): number {
  if (entries.length === 0) {
    return PLOT_PAD_RIGHT;
  }
  const longest = Math.max(
    ...entries.map(
      (entry) => entry.label.length * PREFECTURA_LEVEL_FONT_SIZE * LEVEL_LABEL_CHAR_EM,
    ),
  );
  return Math.max(PLOT_PAD_RIGHT, LEVEL_LABEL_AIR + longest);
}

function buildPlotLevels(
  entries: readonly LevelEntry[],
  toY: (cm: number) => number,
  plotRight: number,
): PrefecturaPlotLevel[] {
  const sorted = [...entries].sort((a, b) => b.cm - a.cm);
  const labelX = plotRight + LEVEL_LABEL_AIR;
  const result: PrefecturaPlotLevel[] = [];
  for (const entry of sorted) {
    const y = toY(entry.cm);
    const previous = result[result.length - 1];
    const desiredLabelY = Math.max(y + LEVEL_LABEL_TEXT_SHIFT, PREFECTURA_LEVEL_FONT_SIZE);
    const labelY = previous
      ? Math.max(desiredLabelY, previous.labelY + LEVEL_LABEL_MIN_GAP)
      : desiredLabelY;
    result.push({
      kind: entry.kind,
      label: entry.label,
      x: labelX,
      y,
      labelY,
    });
  }
  return result;
}

function computeXDomain(
  points: readonly PrefecturaHistoryPoint[],
  days: PrefecturaHistoryDays,
  now: Date,
): { startMs: number; endMs: number } {
  const windowEndMs = now.getTime();
  const windowStartMs = windowEndMs - days * HOURS_PER_DAY * MS_PER_HOUR;
  if (points.length === 0) {
    return { startMs: windowStartMs, endMs: windowEndMs };
  }
  const timestamps = points.map((p) => p.observedAt.getTime());
  const startMs = Math.max(windowStartMs, Math.min(...timestamps));
  const endMs = Math.min(windowEndMs, Math.max(...timestamps));
  if (endMs <= startMs) {
    return { startMs: startMs - MS_PER_HOUR, endMs: startMs + MS_PER_HOUR };
  }
  return { startMs, endMs };
}

export function buildPrefecturaPlot(input: BuildPrefecturaPlotInput): PrefecturaPlot {
  const width = clampWidth(input.width);
  const height = computeHeight(width, input.room);
  const entries = levelEntries(input.levels);
  const plotRight = width - rightPaddingForLevels(entries);
  const plotWidth = plotRight - PLOT_PAD_LEFT;
  const plotHeight = height - PAD_TOP - PAD_BOTTOM;

  const { startMs, endMs } = computeXDomain(input.points, input.days, input.now);
  const timeSpan = Math.max(1, endMs - startMs);
  const toX = (ms: number) => PLOT_PAD_LEFT + ((ms - startMs) / timeSpan) * plotWidth;

  const { minCm, maxCm } = computeYRange(input.points, input.levels);
  const cmSpan = Math.max(1, maxCm - minCm);
  const toY = (cm: number) => PAD_TOP + (1 - (cm - minCm) / cmSpan) * plotHeight;

  const plotPoints = buildPlotPoints(input.points, toX, toY);

  return {
    width,
    height,
    plotRight,
    points: plotPoints,
    segments: buildSegments(plotPoints),
    levels: buildPlotLevels(entries, toY, plotRight),
    xTicks: buildXTicks(startMs, endMs, toX),
    yMarks: buildYMarks(minCm, maxCm, toY),
  };
}
