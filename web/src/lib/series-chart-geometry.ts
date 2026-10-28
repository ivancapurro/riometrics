import { calendarDaysBetween, isMissingDayBetween } from "./calendar-date";

const PLOT_WIDTH = 320;
const PLOT_HEIGHT = 180;
const PAD_TOP = 16;
const PAD_RIGHT = 12;
const PAD_BOTTOM = 36;
const PAD_LEFT = 12;
const MIN_Y_SPAN = 1;
const AXIS_LABEL_GAP = 8;

export const SERIES_POINT_RADIUS = 4;
export const SERIES_SELECTED_RADIUS = 6;
export const SERIES_LINE_COLOR = "#1c3d5a";
export const SELECTED_STROKE_COLOR = "#1c1c1c";
export const SELECTED_STROKE_WIDTH = 2;

const LEVEL_COLORS = ["#8a4b00", "#9b1c1c"] as const;
const ALERT_LEVEL_DASH = "5 4";
const EVACUATION_LEVEL_DASH = "2 3";
const LEVEL_DASHES = [ALERT_LEVEL_DASH, EVACUATION_LEVEL_DASH] as const;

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

export type ChartSegment = {
  key: string;
  points: readonly PlacedDatum[];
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
  axisLabelY: number;
  points: readonly PlacedDatum[];
  segments: readonly ChartSegment[];
  levels: readonly PlacedLevel[];
};

export type SeriesPlotInput = {
  points: readonly ChartDatum[];
  levels: readonly ChartLevel[];
  yMaxAtLeast: number;
  domainStart: string;
  domainEnd: string;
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
};

type YBounds = {
  yMin: number;
  yMax: number;
};

export function levelColor(index: number): string {
  const color = LEVEL_COLORS[index % LEVEL_COLORS.length];
  return color ?? SERIES_LINE_COLOR;
}

export function levelDash(index: number): string {
  const dash = LEVEL_DASHES[index % LEVEL_DASHES.length];
  return dash ?? ALERT_LEVEL_DASH;
}

export function buildSeriesPlot(input: SeriesPlotInput): SeriesPlot {
  const frame = plotFrame(input);
  const points = placePoints(input.points, frame);
  return assemblePlot(frame, points, placeLevels(input.levels, frame));
}

function assemblePlot(
  frame: PlotFrame,
  points: readonly PlacedDatum[],
  levels: readonly PlacedLevel[],
): SeriesPlot {
  return {
    width: PLOT_WIDTH,
    height: PLOT_HEIGHT,
    yMin: frame.yMin,
    yMax: frame.yMax,
    plotLeft: frame.plotLeft,
    plotRight: frame.plotRight,
    plotTop: frame.plotTop,
    plotBottom: frame.plotBottom,
    axisLabelY: PLOT_HEIGHT - AXIS_LABEL_GAP,
    points,
    segments: chartSegments(points),
    levels,
  };
}

function plotFrame(input: SeriesPlotInput): PlotFrame {
  const bounds = yBounds(input);
  return {
    plotLeft: PAD_LEFT + SERIES_SELECTED_RADIUS,
    plotRight: PLOT_WIDTH - PAD_RIGHT - SERIES_SELECTED_RADIUS,
    plotTop: PAD_TOP + SERIES_SELECTED_RADIUS,
    plotBottom: PLOT_HEIGHT - PAD_BOTTOM - SERIES_SELECTED_RADIUS,
    yMin: bounds.yMin,
    yMax: bounds.yMax,
    domainStart: input.domainStart,
    domainEnd: input.domainEnd,
  };
}

function yBounds(input: SeriesPlotInput): YBounds {
  const values = scaleValues(input);
  const yMax = highest(values, input.yMaxAtLeast);
  const yMin = lowest(values, yMax);
  if (yMin < yMax) {
    return { yMin, yMax };
  }
  return { yMin: yMax - MIN_Y_SPAN, yMax };
}

function scaleValues(input: SeriesPlotInput): number[] {
  const values = input.points.map((point) => point.value);
  for (const level of input.levels) {
    values.push(level.value);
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

function placePoints(points: readonly ChartDatum[], frame: PlotFrame): PlacedDatum[] {
  return points.map((point) => placePoint(point, frame));
}

function placePoint(point: ChartDatum, frame: PlotFrame): PlacedDatum {
  return { ...point, x: xFor(point.date, frame), y: yFor(point.value, frame) };
}

function placeLevels(levels: readonly ChartLevel[], frame: PlotFrame): PlacedLevel[] {
  return levels.map((level) => ({ ...level, y: yFor(level.value, frame) }));
}

function xFor(date: string, frame: PlotFrame): number {
  const span = calendarDaysBetween(frame.domainEnd, frame.domainStart);
  const width = frame.plotRight - frame.plotLeft;
  if (span <= 0) {
    return frame.plotLeft + width / 2;
  }
  const offset = calendarDaysBetween(date, frame.domainStart);
  return frame.plotLeft + (offset / span) * width;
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
