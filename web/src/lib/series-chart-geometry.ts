import {
  calendarDaysBetween,
  formatDayMonth,
  formatMonthAbbreviation,
  isMissingDayBetween,
  parseCalendarDate,
  shiftCalendarDate,
} from "./calendar-date";
import { CENTIMETERS_PER_METER } from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import { formatNumberUnit } from "./number-unit";

export const DEFAULT_PLOT_WIDTH = 328;
const MIN_PLOT_WIDTH = 288;
const MAX_PLOT_WIDTH = 640;
const PLOT_HEIGHT_RATIO = 0.74;
const MIN_PLOT_HEIGHT = 220;
const MAX_PLOT_HEIGHT = 340;
const PAD_LEFT = 2;
const PAD_TOP = 12;
const PAD_RIGHT = 4;
const PAD_BOTTOM = 26;
const Y_LABEL_WIDTH = 26;
const Y_LABEL_AIR = 5;
const LEVEL_LABEL_AIR = 6;
const X_LABEL_OFFSET = 17;
const TEXT_CENTER_SHIFT = 4;
const VALUE_LABEL_LIFT = 8;
const VALUE_LABEL_BELOW = 16;
const Y_MARGIN_RATIO = 0.1;
const Y_MARGIN_MIN_CM = 20;
const MIN_Y_MARK_SPAN_CM = 2 * CENTIMETERS_PER_METER;
const METER_UNIT = "m";
const WEEK_DAYS = 7;
const SEVEN_DAY_LOOKBACK = 6;
const TICK_STEPS_DAYS = [WEEK_DAYS, 2 * WEEK_DAYS] as const;
const AVERAGE_DAYS_PER_MONTH = 30.44;
const MONTHS_PER_YEAR = 12;
const FIRST_DAY_OF_MONTH = 1;
const DAY_STEP = 1;
const TREND_SHARE = 0.35;

export const AXIS_FONT_SIZE = 12;
export const LEVEL_LABEL_FONT_SIZE = 11;
export const LEVEL_LABEL_CHAR_EM = 0.5;
export const LEVEL_LABEL_MIN_GAP = 14;
export const SERIES_POINT_RADIUS = 2.5;
export const SELECTED_POINT_RADIUS = 4;
export const SELECTED_STROKE_WIDTH = 2;
export const X_TICK_MIN_SPACING = 32;

const ALERT_LEVEL_CLASS = "series-level-alert";
const EVACUATION_LEVEL_CLASS = "series-level-evacuation";
const LEVEL_CLASSES = [ALERT_LEVEL_CLASS, EVACUATION_LEVEL_CLASS] as const;
const ALERT_LEVEL_DASH = "5 4";
const EVACUATION_LEVEL_DASH = "2 3";
const LEVEL_DASHES = [ALERT_LEVEL_DASH, EVACUATION_LEVEL_DASH] as const;
const ALERT_ZONE_CLASS = "series-zone-alert";
const EVACUATION_ZONE_CLASS = "series-zone-evacuation";
const ZONE_CLASSES = [ALERT_ZONE_CLASS, EVACUATION_ZONE_CLASS] as const;
const ALERT_LABEL_CLASS = "series-label-alert";
const EVACUATION_LABEL_CLASS = "series-label-evacuation";
const LABEL_CLASSES = [ALERT_LABEL_CLASS, EVACUATION_LABEL_CLASS] as const;

export type ChartDatum = {
  date: string;
  value: number;
};

export type ChartLevel = {
  value: number;
  label: string;
};

export type PlacedDatum = ChartDatum & {
  x: number;
  y: number;
};

export type PlacedLevel = ChartLevel & {
  index: number;
  y: number;
};

export type ChartBandPoint = {
  date: string;
  lowerCm: number;
  meanCm: number;
  upperCm: number;
};

export type ChartTrend = {
  todayDate: string;
  points: readonly ChartBandPoint[];
  label: string;
};

export type PlacedXY = {
  x: number;
  y: number;
};

export type PlacedZone = {
  index: number;
  top: number;
  bottom: number;
};

export type PlacedTrend = {
  label: string;
  todayX: number;
  outline: readonly PlacedXY[];
  center: readonly PlacedXY[];
};

export type PlacedDayMark = {
  date: string;
  label: string;
  x: number;
};

export type ChartSegment = {
  key: string;
  points: readonly PlacedDatum[];
};

export type ChartArea = {
  key: string;
  points: readonly PlacedXY[];
};

export type AxisLabel = {
  key: string;
  label: string;
  x: number;
  y: number;
};

export type GridLine = {
  key: string;
  y: number;
};

export type LevelLabel = {
  value: number;
  index: number;
  label: string;
  x: number;
  y: number;
};

export type ValueLabel = {
  label: string;
  x: number;
  y: number;
};

export type SeriesPlot = {
  width: number;
  height: number;
  yMin: number;
  yMax: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  points: readonly PlacedDatum[];
  latest: PlacedDatum | null;
  valueLabel: ValueLabel | null;
  segments: readonly ChartSegment[];
  areas: readonly ChartArea[];
  levels: readonly PlacedLevel[];
  levelLabels: readonly LevelLabel[];
  trend: PlacedTrend | null;
  pastDay: PlacedDayMark | null;
  zones: readonly PlacedZone[];
  grid: readonly GridLine[];
  yLabels: readonly AxisLabel[];
  xLabels: readonly AxisLabel[];
};

export type SeriesPlotInput = {
  points: readonly ChartDatum[];
  levels: readonly ChartLevel[];
  yMaxAtLeast: number;
  domainStart: string;
  domainEnd: string;
  pastDay?: string | null;
  trend?: ChartTrend;
  width?: number;
};

type PlotFrame = {
  width: number;
  height: number;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
  yMin: number;
  yMax: number;
  domainStart: string;
  domainEnd: string;
  xSpans: XSpans;
};

type DateSpan = {
  fromDate: string;
  toDate: string;
  fromX: number;
  toX: number;
};

type XSpans = {
  history: DateSpan;
  trend: DateSpan | null;
};

type YBounds = {
  yMin: number;
  yMax: number;
};

type CmRange = {
  low: number;
  high: number;
};

type AxisDate = {
  date: string;
  label: string;
};

export function levelClass(index: number): string {
  const className = LEVEL_CLASSES[index % LEVEL_CLASSES.length];
  return className ?? ALERT_LEVEL_CLASS;
}

export function levelDash(index: number): string {
  const dash = LEVEL_DASHES[index % LEVEL_DASHES.length];
  return dash ?? ALERT_LEVEL_DASH;
}

export function levelZoneClass(index: number): string {
  const className = ZONE_CLASSES[index % ZONE_CLASSES.length];
  return className ?? ALERT_ZONE_CLASS;
}

export function levelLabelClass(index: number): string {
  const className = LABEL_CLASSES[index % LABEL_CLASSES.length];
  return className ?? ALERT_LABEL_CLASS;
}

export function buildSeriesPlot(input: SeriesPlotInput): SeriesPlot {
  const frame = plotFrame(input);
  const points = placePoints(input.points, frame);
  const segments = chartSegments(points);
  const levels = placeLevels(input.levels, frame);
  return {
    width: frame.width,
    height: frame.height,
    yMin: frame.yMin,
    yMax: frame.yMax,
    plotLeft: frame.plotLeft,
    plotRight: frame.plotRight,
    plotTop: frame.plotTop,
    plotBottom: frame.plotBottom,
    points,
    latest: points[points.length - 1] ?? null,
    valueLabel: valueLabelFor(points[points.length - 1] ?? null),
    segments,
    areas: segments.map((segment) => chartArea(segment, frame)),
    levels,
    levelLabels: placeLevelLabels(levels, frame),
    trend: placeTrend(input.trend, frame),
    pastDay: placePastDay(input.pastDay, frame),
    zones: placeZones(levels, frame),
    grid: gridLines(frame),
    yLabels: yAxisLabels(frame),
    xLabels: xAxisLabels(frame),
  };
}

function plotFrame(input: SeriesPlotInput): PlotFrame {
  const width = clampPlotWidth(input.width ?? DEFAULT_PLOT_WIDTH);
  const height = plotHeight(width);
  const bounds = yBounds(input);
  const plotLeft = PAD_LEFT + Y_LABEL_WIDTH + Y_LABEL_AIR;
  const plotRight = width - PAD_RIGHT - levelLabelReserve(input.levels);
  return {
    width,
    height,
    plotLeft,
    plotRight,
    plotTop: PAD_TOP,
    plotBottom: height - PAD_BOTTOM,
    yMin: bounds.yMin,
    yMax: bounds.yMax,
    domainStart: input.domainStart,
    domainEnd: input.domainEnd,
    xSpans: xSpansFor(input, plotLeft, plotRight),
  };
}

function clampPlotWidth(width: number): number {
  return Math.min(Math.max(width, MIN_PLOT_WIDTH), MAX_PLOT_WIDTH);
}

function plotHeight(width: number): number {
  const proportional = Math.round(width * PLOT_HEIGHT_RATIO);
  return Math.min(Math.max(proportional, MIN_PLOT_HEIGHT), MAX_PLOT_HEIGHT);
}

function levelLabelReserve(levels: readonly ChartLevel[]): number {
  const longest = Math.max(0, ...levels.map((level) => estimatedTextWidth(level.label)));
  return LEVEL_LABEL_AIR + longest;
}

function estimatedTextWidth(text: string): number {
  return text.length * LEVEL_LABEL_FONT_SIZE * LEVEL_LABEL_CHAR_EM;
}

function xSpansFor(input: SeriesPlotInput, plotLeft: number, plotRight: number): XSpans {
  const hingeDate = trendHingeDate(input);
  if (hingeDate === null) {
    const history = {
      fromDate: input.domainStart,
      toDate: input.domainEnd,
      fromX: plotLeft,
      toX: plotRight,
    };
    return { history, trend: null };
  }
  const hingeX = plotRight - (plotRight - plotLeft) * TREND_SHARE;
  return {
    history: { fromDate: input.domainStart, toDate: hingeDate, fromX: plotLeft, toX: hingeX },
    trend: { fromDate: hingeDate, toDate: input.domainEnd, fromX: hingeX, toX: plotRight },
  };
}

function trendHingeDate(input: SeriesPlotInput): string | null {
  const trend = input.trend;
  if (trend === undefined || trend.points.length === 0 || trend.todayDate >= input.domainEnd) {
    return null;
  }
  return trend.todayDate;
}

function yBounds(input: SeriesPlotInput): YBounds {
  const values = scaleValues(input);
  const top = highest(values, input.yMaxAtLeast);
  const marks = wholeMeterRange(lowest(values, top), top);
  const margin = Math.max((marks.high - marks.low) * Y_MARGIN_RATIO, Y_MARGIN_MIN_CM);
  return { yMin: marks.low - margin, yMax: marks.high + margin };
}

function wholeMeterRange(low: number, high: number): CmRange {
  const floorCm = Math.floor(low / CENTIMETERS_PER_METER) * CENTIMETERS_PER_METER;
  const ceilCm = Math.ceil(high / CENTIMETERS_PER_METER) * CENTIMETERS_PER_METER;
  const shortfallCm = Math.max(MIN_Y_MARK_SPAN_CM - (ceilCm - floorCm), 0);
  return { low: floorCm, high: ceilCm + shortfallCm };
}

function scaleValues(input: SeriesPlotInput): number[] {
  const values = input.points.map((point) => point.value);
  for (const level of input.levels) {
    values.push(level.value);
  }
  for (const point of input.trend?.points ?? []) {
    values.push(point.lowerCm, point.upperCm);
  }
  return values;
}

function highest(values: readonly number[], floor: number): number {
  let peak = floor;
  for (const value of values) {
    if (value > peak) {
      peak = value;
    }
  }
  return peak;
}

function lowest(values: readonly number[], start: number): number {
  let floor = start;
  for (const value of values) {
    if (value < floor) {
      floor = value;
    }
  }
  return floor;
}

function wholeMeters(frame: PlotFrame): number[] {
  const first = Math.ceil(frame.yMin / CENTIMETERS_PER_METER);
  const last = Math.floor(frame.yMax / CENTIMETERS_PER_METER);
  return Array.from({ length: Math.max(last - first + 1, 0) }, (_item, index) => first + index);
}

function gridLines(frame: PlotFrame): GridLine[] {
  return wholeMeters(frame).map((meters) => ({
    key: String(meters),
    y: yFor(meters * CENTIMETERS_PER_METER, frame),
  }));
}

function yAxisLabels(frame: PlotFrame): AxisLabel[] {
  return wholeMeters(frame).map((meters) => yAxisLabel(meters, frame));
}

function yAxisLabel(meters: number, frame: PlotFrame): AxisLabel {
  return {
    key: String(meters),
    label: formatNumberUnit(meters, METER_UNIT),
    x: frame.plotLeft - Y_LABEL_AIR,
    y: yFor(meters * CENTIMETERS_PER_METER, frame) + TEXT_CENTER_SHIFT,
  };
}

function xAxisLabels(frame: PlotFrame): AxisLabel[] {
  return axisDates(frame).map((tick) => ({
    key: tick.date,
    label: tick.label,
    x: xFor(tick.date, frame),
    y: frame.plotBottom + X_LABEL_OFFSET,
  }));
}

function axisDates(frame: PlotFrame): AxisDate[] {
  const historyEnd = frame.xSpans.history.toDate;
  if (isSevenDayHistory(frame.domainStart, historyEnd)) {
    return endpointDates(frame.domainStart, historyEnd);
  }
  return spacedAxisDates(frame);
}

function isSevenDayHistory(start: string, end: string): boolean {
  return calendarDaysBetween(end, start) === SEVEN_DAY_LOOKBACK;
}

function endpointDates(start: string, end: string): AxisDate[] {
  return [start, end].map((date) => ({ date, label: formatDayMonth(date) }));
}

function spacedAxisDates(frame: PlotFrame): AxisDate[] {
  const span = calendarDaysBetween(frame.domainEnd, frame.domainStart);
  if (span <= 0) {
    return [];
  }
  const pixelsPerDay = narrowestPixelsPerDay(frame);
  const dayStep = TICK_STEPS_DAYS.find((step) => pixelsPerDay * step >= X_TICK_MIN_SPACING);
  if (dayStep !== undefined) {
    return dayAxisDates(frame.domainStart, span, dayStep);
  }
  const monthSpacing = pixelsPerDay * AVERAGE_DAYS_PER_MONTH;
  return monthlyAxisDates(frame.domainStart, span, Math.ceil(X_TICK_MIN_SPACING / monthSpacing));
}

function narrowestPixelsPerDay(frame: PlotFrame): number {
  const { history, trend } = frame.xSpans;
  const trendPixelsPerDay = trend === null ? Number.POSITIVE_INFINITY : pixelsPerDayWithin(trend);
  return Math.min(pixelsPerDayWithin(history), trendPixelsPerDay);
}

function pixelsPerDayWithin(span: DateSpan): number {
  const days = calendarDaysBetween(span.toDate, span.fromDate);
  if (days <= 0) {
    return Number.POSITIVE_INFINITY;
  }
  return (span.toX - span.fromX) / days;
}

function dayAxisDates(start: string, span: number, step: number): AxisDate[] {
  return dayOffsets(span, step).map((offset) => {
    const date = shiftCalendarDate(start, offset);
    return { date, label: formatDayMonth(date) };
  });
}

function monthlyAxisDates(start: string, span: number, monthStep: number): AxisDate[] {
  return dayOffsets(span, DAY_STEP)
    .map((offset) => shiftCalendarDate(start, offset))
    .filter((date) => isMonthTick(date, monthStep))
    .map((date) => ({ date, label: formatMonthAbbreviation(date) }));
}

function isMonthTick(date: string, monthStep: number): boolean {
  const { year, month, day } = parseCalendarDate(date);
  const monthIndex = year * MONTHS_PER_YEAR + month - 1;
  return day === FIRST_DAY_OF_MONTH && monthIndex % monthStep === 0;
}

function dayOffsets(span: number, step: number): number[] {
  return Array.from({ length: Math.floor(span / step) + 1 }, (_item, index) => index * step);
}

function placePoints(points: readonly ChartDatum[], frame: PlotFrame): PlacedDatum[] {
  return points.map((point) => placePoint(point, frame));
}

function placePoint(point: ChartDatum, frame: PlotFrame): PlacedDatum {
  return { ...point, x: xFor(point.date, frame), y: yFor(point.value, frame) };
}

function placeLevels(levels: readonly ChartLevel[], frame: PlotFrame): PlacedLevel[] {
  return levels.map((level, index) => ({ ...level, index, y: yFor(level.value, frame) }));
}

function placeZones(levels: readonly PlacedLevel[], frame: PlotFrame): PlacedZone[] {
  return levels.map((level, index) => ({
    index,
    top: levels[index + 1]?.y ?? frame.plotTop,
    bottom: level.y,
  }));
}

function placeLevelLabels(levels: readonly PlacedLevel[], frame: PlotFrame): LevelLabel[] {
  const topDown = [...levels].sort((left, right) => left.y - right.y);
  const labels: LevelLabel[] = [];
  for (const level of topDown) {
    labels.push(levelLabelFor(level, frame, labels[labels.length - 1]));
  }
  return labels;
}

function levelLabelFor(
  level: PlacedLevel,
  frame: PlotFrame,
  above: LevelLabel | undefined,
): LevelLabel {
  return {
    value: level.value,
    index: level.index,
    label: level.label,
    x: frame.plotRight + LEVEL_LABEL_AIR,
    y: levelLabelBaseline(level.y, above),
  };
}

function levelLabelBaseline(lineY: number, above: LevelLabel | undefined): number {
  const onLine = Math.max(lineY + TEXT_CENTER_SHIFT, LEVEL_LABEL_FONT_SIZE);
  if (above === undefined) {
    return onLine;
  }
  return Math.max(onLine, above.y + LEVEL_LABEL_MIN_GAP);
}

function valueLabelFor(latest: PlacedDatum | null): ValueLabel | null {
  if (latest === null) {
    return null;
  }
  const above = latest.y - VALUE_LABEL_LIFT;
  return {
    label: formatHeightMeters(latest.value),
    x: latest.x,
    y: above >= LEVEL_LABEL_FONT_SIZE ? above : latest.y + VALUE_LABEL_BELOW,
  };
}

function placeTrend(trend: ChartTrend | undefined, frame: PlotFrame): PlacedTrend | null {
  if (trend === undefined || trend.points.length === 0) {
    return null;
  }
  return {
    label: trend.label,
    todayX: xFor(trend.todayDate, frame),
    outline: bandOutline(trend.points, frame),
    center: trend.points.map((point) => placeXY(point.date, point.meanCm, frame)),
  };
}

function placePastDay(pastDay: string | null | undefined, frame: PlotFrame): PlacedDayMark | null {
  if (pastDay === undefined || pastDay === null) {
    return null;
  }
  if (pastDay < frame.domainStart || pastDay > frame.xSpans.history.toDate) {
    return null;
  }
  return {
    date: pastDay,
    label: formatDayMonth(pastDay),
    x: xFor(pastDay, frame),
  };
}

function bandOutline(points: readonly ChartBandPoint[], frame: PlotFrame): PlacedXY[] {
  const upper = points.map((point) => placeXY(point.date, point.upperCm, frame));
  const lower = points.map((point) => placeXY(point.date, point.lowerCm, frame));
  return [...upper, ...lower.reverse()];
}

function placeXY(date: string, value: number, frame: PlotFrame): PlacedXY {
  return { x: xFor(date, frame), y: yFor(value, frame) };
}

function chartArea(segment: ChartSegment, frame: PlotFrame): ChartArea {
  const first = segment.points[0];
  const last = segment.points[segment.points.length - 1];
  if (first === undefined || last === undefined) {
    return { key: segment.key, points: [] };
  }
  const line = segment.points.map((point) => ({ x: point.x, y: point.y }));
  return {
    key: segment.key,
    points: [{ x: first.x, y: frame.plotBottom }, ...line, { x: last.x, y: frame.plotBottom }],
  };
}

function xFor(date: string, frame: PlotFrame): number {
  const { history, trend } = frame.xSpans;
  if (trend !== null && date > history.toDate) {
    return xWithin(date, trend);
  }
  return xWithin(date, history);
}

function xWithin(date: string, span: DateSpan): number {
  const days = calendarDaysBetween(span.toDate, span.fromDate);
  if (days <= 0) {
    return (span.fromX + span.toX) / 2;
  }
  const offset = calendarDaysBetween(date, span.fromDate);
  return span.fromX + (offset / days) * (span.toX - span.fromX);
}

function yFor(value: number, frame: PlotFrame): number {
  const span = frame.yMax - frame.yMin;
  const height = frame.plotBottom - frame.plotTop;
  if (span <= 0) {
    return frame.plotTop + height / 2;
  }
  const ratio = (value - frame.yMin) / span;
  return frame.plotBottom - ratio * height;
}

function chartSegments(points: readonly PlacedDatum[]): ChartSegment[] {
  const segments: ChartSegment[] = [];
  let run: PlacedDatum[] = [];
  for (const point of points) {
    if (breaksRun(run, point)) {
      pushRun(segments, run);
      run = [];
    }
    run.push(point);
  }
  pushRun(segments, run);
  return segments;
}

function breaksRun(run: readonly PlacedDatum[], point: PlacedDatum): boolean {
  const previous = run[run.length - 1];
  if (previous === undefined) {
    return false;
  }
  return isMissingDayBetween(previous.date, point.date);
}

function pushRun(segments: ChartSegment[], run: readonly PlacedDatum[]): void {
  const first = run[0];
  if (first === undefined || run.length < 2) {
    return;
  }
  segments.push({ key: first.date, points: [...run] });
}
