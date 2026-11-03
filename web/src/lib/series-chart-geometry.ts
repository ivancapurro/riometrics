import {
  calendarDaysBetween,
  formatDayMonth,
  formatMonthAbbreviation,
  isMissingDayBetween,
  parseCalendarDate,
  shiftCalendarDate,
} from "./calendar-date";
import { CENTIMETERS_PER_METER } from "./constants";
import { formatNumberUnit } from "./number-unit";

const PLOT_WIDTH = 288;
const PLOT_HEIGHT = 220;
const PAD_TOP = 16;
const PAD_RIGHT = 12;
const PAD_BOTTOM = 36;
const PAD_LEFT = 4;
const Y_LABEL_WIDTH = 32;
const Y_LABEL_AIR = 5;
const Y_LABEL_BASELINE_SHIFT = 4;
const Y_MARGIN_RATIO = 0.1;
const Y_MARGIN_MIN_CM = 20;
const MIN_Y_MARK_SPAN_CM = 2 * CENTIMETERS_PER_METER;
const METER_UNIT = "m";
const AXIS_LABEL_GAP = 8;
const AXIS_LABEL_Y = PLOT_HEIGHT - AXIS_LABEL_GAP;
const WEEK_DAYS = 7;
const AVERAGE_DAYS_PER_MONTH = 30.44;
const MONTHS_PER_YEAR = 12;
const FIRST_DAY_OF_MONTH = 1;
const DAY_STEP = 1;
const RULE_MARK_STEP_CM = 50;
const TREND_SHARE = 0.3;

export const SERIES_POINT_RADIUS = 4;
export const SERIES_SELECTED_RADIUS = 6;
export const SELECTED_STROKE_WIDTH = 2;
export const X_TICK_MIN_SPACING = 32;
export const AXIS_FONT_SIZE = 12;
export const WHOLE_RULE_MARK_LENGTH = 8;
export const HALF_RULE_MARK_LENGTH = 4;
export const LEVEL_LABEL_INSET = 4;
export const LEVEL_LABEL_LIFT = 4;
export const LEVEL_LABEL_MIN_GAP = 14;

const ALERT_LEVEL_CLASS = "series-level-alert";
const EVACUATION_LEVEL_CLASS = "series-level-evacuation";
const LEVEL_CLASSES = [ALERT_LEVEL_CLASS, EVACUATION_LEVEL_CLASS] as const;
const ALERT_LEVEL_DASH = "5 4";
const EVACUATION_LEVEL_DASH = "2 3";
const LEVEL_DASHES = [ALERT_LEVEL_DASH, EVACUATION_LEVEL_DASH] as const;
const ALERT_ZONE_CLASS = "series-zone-alert";
const EVACUATION_ZONE_CLASS = "series-zone-evacuation";
const ZONE_CLASSES = [ALERT_ZONE_CLASS, EVACUATION_ZONE_CLASS] as const;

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

export type RuleMark = {
  key: string;
  y: number;
  whole: boolean;
};

export type PlacedTrend = {
  label: string;
  todayX: number;
  outline: readonly PlacedXY[];
  center: readonly PlacedXY[];
};

export type ChartSegment = {
  key: string;
  points: readonly PlacedDatum[];
};

export type AxisLabel = {
  key: string;
  label: string;
  x: number;
  y: number;
};

export type LevelLabel = {
  value: number;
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
  segments: readonly ChartSegment[];
  levels: readonly PlacedLevel[];
  levelLabels: readonly LevelLabel[];
  trend: PlacedTrend | null;
  zones: readonly PlacedZone[];
  marks: readonly RuleMark[];
  yLabels: readonly AxisLabel[];
  xLabels: readonly AxisLabel[];
};

export type SeriesPlotInput = {
  points: readonly ChartDatum[];
  levels: readonly ChartLevel[];
  yMaxAtLeast: number;
  domainStart: string;
  domainEnd: string;
  trend?: ChartTrend;
};

type PlotFrame = {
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

export function buildSeriesPlot(input: SeriesPlotInput): SeriesPlot {
  const frame = plotFrame(input);
  return assemblePlot(frame, {
    points: placePoints(input.points, frame),
    levels: placeLevels(input.levels, frame),
    trend: placeTrend(input.trend, frame),
  });
}

type PlacedParts = {
  points: readonly PlacedDatum[];
  levels: readonly PlacedLevel[];
  trend: PlacedTrend | null;
};

function assemblePlot(frame: PlotFrame, parts: PlacedParts): SeriesPlot {
  return {
    width: PLOT_WIDTH,
    height: PLOT_HEIGHT,
    yMin: frame.yMin,
    yMax: frame.yMax,
    plotLeft: frame.plotLeft,
    plotRight: frame.plotRight,
    plotTop: frame.plotTop,
    plotBottom: frame.plotBottom,
    points: parts.points,
    segments: chartSegments(parts.points),
    levels: parts.levels,
    levelLabels: placeLevelLabels(parts.levels, frame),
    trend: parts.trend,
    zones: placeZones(parts.levels, frame),
    marks: ruleMarks(frame),
    yLabels: yAxisLabels(frame),
    xLabels: xAxisLabels(frame),
  };
}

function plotFrame(input: SeriesPlotInput): PlotFrame {
  const bounds = yBounds(input);
  const plotLeft = PAD_LEFT + Y_LABEL_WIDTH + SERIES_SELECTED_RADIUS;
  const plotRight = PLOT_WIDTH - PAD_RIGHT - SERIES_SELECTED_RADIUS;
  return {
    plotLeft,
    plotRight,
    plotTop: PAD_TOP + SERIES_SELECTED_RADIUS,
    plotBottom: PLOT_HEIGHT - PAD_BOTTOM - SERIES_SELECTED_RADIUS,
    yMin: bounds.yMin,
    yMax: bounds.yMax,
    domainStart: input.domainStart,
    domainEnd: input.domainEnd,
    xSpans: xSpansFor(input, plotLeft, plotRight),
  };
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

function yAxisLabels(frame: PlotFrame): AxisLabel[] {
  const first = Math.ceil(frame.yMin / CENTIMETERS_PER_METER);
  const last = Math.floor(frame.yMax / CENTIMETERS_PER_METER);
  return Array.from({ length: Math.max(last - first + 1, 0) }, (_item, index) =>
    yAxisLabel(first + index, frame),
  );
}

function yAxisLabel(meters: number, frame: PlotFrame): AxisLabel {
  return {
    key: String(meters),
    label: formatNumberUnit(meters, METER_UNIT),
    x: frame.plotLeft - WHOLE_RULE_MARK_LENGTH - Y_LABEL_AIR,
    y: yFor(meters * CENTIMETERS_PER_METER, frame) + Y_LABEL_BASELINE_SHIFT,
  };
}

function xAxisLabels(frame: PlotFrame): AxisLabel[] {
  return axisDates(frame).map((tick) => ({
    key: tick.date,
    label: tick.label,
    x: xFor(tick.date, frame),
    y: AXIS_LABEL_Y,
  }));
}

function axisDates(frame: PlotFrame): AxisDate[] {
  const span = calendarDaysBetween(frame.domainEnd, frame.domainStart);
  if (span <= 0) {
    return [];
  }
  const pixelsPerDay = narrowestPixelsPerDay(frame);
  const weeklySpacing = pixelsPerDay * WEEK_DAYS;
  if (weeklySpacing >= X_TICK_MIN_SPACING) {
    return weeklyAxisDates(frame.domainStart, span);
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

function weeklyAxisDates(start: string, span: number): AxisDate[] {
  return dayOffsets(span, WEEK_DAYS).map((offset) => {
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
  return levels.map((level) => ({ ...level, y: yFor(level.value, frame) }));
}

function placeZones(levels: readonly PlacedLevel[], frame: PlotFrame): PlacedZone[] {
  return levels.map((level, index) => ({
    index,
    top: levels[index + 1]?.y ?? frame.plotTop,
    bottom: level.y,
  }));
}

function ruleMarks(frame: PlotFrame): RuleMark[] {
  const first = Math.ceil(frame.yMin / RULE_MARK_STEP_CM);
  const last = Math.floor(frame.yMax / RULE_MARK_STEP_CM);
  return Array.from({ length: Math.max(last - first + 1, 0) }, (_item, index) => {
    const cm = (first + index) * RULE_MARK_STEP_CM;
    return { key: String(cm), y: yFor(cm, frame), whole: cm % CENTIMETERS_PER_METER === 0 };
  });
}

function placeLevelLabels(levels: readonly PlacedLevel[], frame: PlotFrame): LevelLabel[] {
  const bottomUp = [...levels].sort((left, right) => right.y - left.y);
  const labels: LevelLabel[] = [];
  for (const level of bottomUp) {
    labels.push({
      value: level.value,
      label: level.label,
      x: frame.plotLeft + LEVEL_LABEL_INSET,
      y: levelLabelBaseline(level, labels[labels.length - 1]),
    });
  }
  return labels;
}

function levelLabelBaseline(level: PlacedLevel, below: LevelLabel | undefined): number {
  const anchor = level.y - LEVEL_LABEL_LIFT;
  if (below === undefined) {
    return anchor;
  }
  return Math.min(anchor, below.y - LEVEL_LABEL_MIN_GAP);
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

function bandOutline(points: readonly ChartBandPoint[], frame: PlotFrame): PlacedXY[] {
  const upper = points.map((point) => placeXY(point.date, point.upperCm, frame));
  const lower = points.map((point) => placeXY(point.date, point.lowerCm, frame));
  return [...upper, ...lower.reverse()];
}

function placeXY(date: string, value: number, frame: PlotFrame): PlacedXY {
  return { x: xFor(date, frame), y: yFor(value, frame) };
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
