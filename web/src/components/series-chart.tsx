import type { KeyboardEvent, MouseEvent } from "react";

import {
  AXIS_FONT_SIZE,
  type AxisLabel,
  buildSeriesPlot,
  type ChartArea,
  type ChartDatum,
  type ChartLevel,
  type ChartTrend,
  LEVEL_LABEL_FONT_SIZE,
  type LevelLabel,
  levelClass,
  levelDash,
  levelLabelClass,
  levelZoneClass,
  type PlacedDatum,
  type PlacedTrend,
  type PlacedXY,
  SELECTED_POINT_RADIUS,
  SELECTED_STROKE_WIDTH,
  SERIES_POINT_RADIUS,
  type SeriesPlot,
  type ValueLabel,
} from "../lib/series-chart-geometry";
import { dateAfterKey, dateNearestX } from "../lib/series-chart-selection";
import { useElementWidth } from "./use-element-width";

const SERIES_STROKE_WIDTH = 2;
const TREND_STROKE_WIDTH = 1.5;
const RULE_STROKE_WIDTH = 1;
const PAST_DAY_STROKE_WIDTH = 1.5;
const TODAY_LABEL_INSET = 4;
const TODAY_LABEL_LIFT = 11;
const PAST_DAY_LABEL_LIFT = 23;
const PAST_DAY_EDGE_ROOM = 36;
const TODAY_LABEL_TEXT = "Hoy";

export type SeriesChartProps = {
  points: readonly ChartDatum[];
  levels: readonly ChartLevel[];
  yMaxAtLeast: number;
  domainStart: string;
  domainEnd: string;
  pastDay?: string | null;
  trend?: ChartTrend;
  trendScaleNote?: string;
  pointLabel: (point: ChartDatum) => string;
  ariaLabel: string;
  idleValueText: string;
  describedBy?: string;
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
};

export function SeriesChart(props: SeriesChartProps) {
  if (props.points.length === 0) {
    return null;
  }
  return (
    <div className="series-chart">
      <MeasuredChart chart={props} />
    </div>
  );
}

function MeasuredChart({ chart }: { chart: SeriesChartProps }) {
  const { ref, width } = useElementWidth();
  const plot = buildSeriesPlot({ ...chart, width });
  return (
    <>
      <div className="series-chart-plot">
        <div className="series-chart-canvas" ref={ref}>
          <ChartSvg plot={plot} chart={chart} />
          <ChartKeyboard plot={plot} chart={chart} />
        </div>
      </div>
      <TrendNote trend={plot.trend} scaleNote={chart.trendScaleNote} />
    </>
  );
}

function TrendNote({ trend, scaleNote }: { trend: PlacedTrend | null; scaleNote?: string }) {
  if (trend === null) {
    return null;
  }
  return (
    <>
      <p className="series-trend-note" data-testid="series-trend-label">
        {trend.label}
      </p>
      <ScaleNote text={scaleNote} />
    </>
  );
}

function ScaleNote({ text }: { text?: string }) {
  if (text === undefined) {
    return null;
  }
  return (
    <p className="scale-note" data-testid="series-scale-note">
      {text}
    </p>
  );
}

function ChartSvg({ plot, chart }: { plot: SeriesPlot; chart: SeriesChartProps }) {
  return (
    <svg
      className="series-chart-svg"
      viewBox={`0 0 ${plot.width} ${plot.height}`}
      width="100%"
      aria-hidden="true"
      focusable="false"
    >
      <LevelZones plot={plot} />
      <GridLines plot={plot} />
      <TrendBand trend={plot.trend} />
      <SeriesAreas areas={plot.areas} />
      <LevelLines plot={plot} />
      <TodayLine plot={plot} />
      <PastDayLine plot={plot} />
      <SeriesLines plot={plot} />
      <Baseline plot={plot} />
      <LatestDot point={plot.latest} />
      <SelectedDot plot={plot} selectedDate={chart.selectedDate} />
      <ValueLabelText label={plot.valueLabel} />
      <AxisLabels labels={plot.yLabels} anchor="end" />
      <AxisLabels labels={plot.xLabels} anchor="middle" />
      <LevelLabels labels={plot.levelLabels} />
      <TodayLabel plot={plot} />
      <PastDayLabel plot={plot} />
    </svg>
  );
}

function LevelZones({ plot }: { plot: SeriesPlot }) {
  return plot.zones.map((zone) => (
    <rect
      key={zone.index}
      data-testid={`series-zone-${zone.index}`}
      className={levelZoneClass(zone.index)}
      x={plot.plotLeft}
      y={zone.top}
      width={plot.plotRight - plot.plotLeft}
      height={zone.bottom - zone.top}
    />
  ));
}

function GridLines({ plot }: { plot: SeriesPlot }) {
  return plot.grid.map((line) => (
    <line
      key={line.key}
      className="series-grid-line"
      x1={plot.plotLeft}
      x2={plot.plotRight}
      y1={line.y}
      y2={line.y}
      strokeWidth={RULE_STROKE_WIDTH}
    />
  ));
}

function Baseline({ plot }: { plot: SeriesPlot }) {
  return (
    <line
      className="series-baseline"
      x1={plot.plotLeft}
      x2={plot.plotRight}
      y1={plot.plotBottom}
      y2={plot.plotBottom}
      strokeWidth={RULE_STROKE_WIDTH}
    />
  );
}

function TrendBand({ trend }: { trend: PlacedTrend | null }) {
  if (trend === null) {
    return null;
  }
  return (
    <>
      <polygon
        data-testid="series-trend-band"
        className="series-trend-band"
        points={polylinePoints(trend.outline)}
      />
      <polyline
        data-testid="series-trend-line"
        className="series-trend-line"
        points={polylinePoints(trend.center)}
        fill="none"
        strokeWidth={TREND_STROKE_WIDTH}
        strokeLinejoin="round"
      />
    </>
  );
}

function SeriesAreas({ areas }: { areas: readonly ChartArea[] }) {
  return areas.map((area) => (
    <polygon key={area.key} className="series-area" points={polylinePoints(area.points)} />
  ));
}

function TodayLine({ plot }: { plot: SeriesPlot }) {
  if (plot.trend === null) {
    return null;
  }
  return (
    <line
      data-testid="series-trend-today"
      className="series-trend-today"
      x1={plot.trend.todayX}
      x2={plot.trend.todayX}
      y1={plot.plotTop}
      y2={plot.plotBottom}
      strokeWidth={RULE_STROKE_WIDTH}
    />
  );
}

function TodayLabel({ plot }: { plot: SeriesPlot }) {
  if (plot.trend === null) {
    return null;
  }
  return (
    <text
      data-testid="series-today-label"
      x={plot.trend.todayX + TODAY_LABEL_INSET}
      y={plot.plotTop + TODAY_LABEL_LIFT}
      fontSize={AXIS_FONT_SIZE}
      className="series-today-label"
    >
      {TODAY_LABEL_TEXT}
    </text>
  );
}

function PastDayLine({ plot }: { plot: SeriesPlot }) {
  if (plot.pastDay === null) {
    return null;
  }
  return (
    <line
      data-testid="series-past-day-line"
      data-date={plot.pastDay.date}
      className="series-past-day-line"
      x1={plot.pastDay.x}
      x2={plot.pastDay.x}
      y1={plot.plotTop}
      y2={plot.plotBottom}
      strokeWidth={PAST_DAY_STROKE_WIDTH}
    />
  );
}

function PastDayLabel({ plot }: { plot: SeriesPlot }) {
  const mark = plot.pastDay;
  if (mark === null) {
    return null;
  }
  const nearRight = plot.plotRight - mark.x < PAST_DAY_EDGE_ROOM;
  return (
    <text
      data-testid="series-past-day-label"
      data-date={mark.date}
      x={nearRight ? mark.x - TODAY_LABEL_INSET : mark.x + TODAY_LABEL_INSET}
      y={plot.plotTop + PAST_DAY_LABEL_LIFT}
      textAnchor={nearRight ? "end" : "start"}
      fontSize={AXIS_FONT_SIZE}
      className="series-past-day-label"
    >
      {mark.label}
    </text>
  );
}

function LevelLines({ plot }: { plot: SeriesPlot }) {
  return plot.levels.map((level) => (
    <line
      key={level.value}
      data-testid={`series-level-${level.value}`}
      x1={plot.plotLeft}
      x2={plot.plotRight}
      y1={level.y}
      y2={level.y}
      className={levelClass(level.index)}
      strokeWidth={RULE_STROKE_WIDTH}
      strokeDasharray={levelDash(level.index)}
    />
  ));
}

function LevelLabels({ labels }: { labels: readonly LevelLabel[] }) {
  return labels.map((item) => (
    <text
      key={item.value}
      data-testid={`series-level-label-${item.value}`}
      x={item.x}
      y={item.y}
      textAnchor="start"
      fontSize={LEVEL_LABEL_FONT_SIZE}
      className={levelLabelClass(item.index)}
    >
      {item.label}
    </text>
  ));
}

function ValueLabelText({ label }: { label: ValueLabel | null }) {
  if (label === null) {
    return null;
  }
  return (
    <text
      data-testid="series-value-label"
      x={label.x}
      y={label.y}
      textAnchor="middle"
      fontSize={LEVEL_LABEL_FONT_SIZE}
      className="series-value-label"
    >
      {label.label}
    </text>
  );
}

function SeriesLines({ plot }: { plot: SeriesPlot }) {
  return plot.segments.map((segment) => (
    <polyline
      key={segment.key}
      data-testid="series-segment"
      points={polylinePoints(segment.points)}
      className="series-line"
      fill="none"
      strokeWidth={SERIES_STROKE_WIDTH}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ));
}

function LatestDot({ point }: { point: PlacedDatum | null }) {
  if (point === null) {
    return null;
  }
  return (
    <circle
      data-testid="series-point-latest"
      data-date={point.date}
      cx={point.x}
      cy={point.y}
      r={SERIES_POINT_RADIUS}
      className="series-latest-dot"
    />
  );
}

function SelectedDot({ plot, selectedDate }: { plot: SeriesPlot; selectedDate: string | null }) {
  const selected = plot.points.find((point) => point.date === selectedDate);
  if (selected === undefined) {
    return null;
  }
  return (
    <circle
      data-testid="series-point-selected"
      data-date={selected.date}
      cx={selected.x}
      cy={selected.y}
      r={SELECTED_POINT_RADIUS}
      className="series-dot-selected"
      strokeWidth={SELECTED_STROKE_WIDTH}
    />
  );
}

function ChartKeyboard(props: { plot: SeriesPlot; chart: SeriesChartProps }) {
  const dates = props.plot.points.map((point) => point.date);
  return (
    <div
      className="series-chart-keyboard"
      data-testid="series-chart"
      role="slider"
      tabIndex={0}
      aria-label={props.chart.ariaLabel}
      aria-valuemin={0}
      aria-valuemax={lastIndex(dates)}
      aria-valuenow={currentIndex(dates, props.chart.selectedDate)}
      aria-valuetext={sliderValueText(props.plot, props.chart)}
      aria-describedby={props.chart.describedBy}
      onKeyDown={(event) => onChartKey(event, props.chart, dates)}
      onClick={(event) => selectBackground(event, props.plot, props.chart.onSelectDate)}
    />
  );
}

function AxisLabels(props: { labels: readonly AxisLabel[]; anchor: "end" | "middle" }) {
  return props.labels.map((item) => (
    <text
      key={item.key}
      x={item.x}
      y={item.y}
      textAnchor={props.anchor}
      fontSize={AXIS_FONT_SIZE}
      className="series-axis-label"
    >
      {item.label}
    </text>
  ));
}

function onChartKey(
  event: KeyboardEvent<HTMLDivElement>,
  chart: SeriesChartProps,
  dates: readonly string[],
): void {
  const next = dateAfterKey({ key: event.key, selectedDate: chart.selectedDate, dates });
  if (next === null) {
    return;
  }
  event.preventDefault();
  chart.onSelectDate(next);
}

function selectBackground(
  event: MouseEvent<HTMLDivElement>,
  plot: SeriesPlot,
  onSelectDate: (date: string) => void,
): void {
  const date = dateAt(event.currentTarget, event.clientX, plot);
  if (date !== null) {
    onSelectDate(date);
  }
}

function dateAt(current: HTMLDivElement, clientX: number, plot: SeriesPlot): string | null {
  const x = viewBoxX(current, clientX, plot.width);
  if (x === null) {
    return null;
  }
  return dateNearestX(plot.points, x);
}

function viewBoxX(current: HTMLDivElement, clientX: number, width: number): number | null {
  const rect = current.getBoundingClientRect();
  if (rect.width <= 0) {
    return null;
  }
  return ((clientX - rect.left) / rect.width) * width;
}

function sliderValueText(plot: SeriesPlot, chart: SeriesChartProps): string {
  const selected = plot.points.find((point) => point.date === chart.selectedDate);
  if (selected === undefined) {
    return chart.idleValueText;
  }
  return chart.pointLabel(selected);
}

function currentIndex(dates: readonly string[], selectedDate: string | null): number {
  if (selectedDate === null) {
    return 0;
  }
  const index = dates.indexOf(selectedDate);
  return index === -1 ? 0 : index;
}

function lastIndex(dates: readonly string[]): number {
  return Math.max(dates.length - 1, 0);
}

function polylinePoints(points: readonly PlacedXY[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}
