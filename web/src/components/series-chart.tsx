import type { KeyboardEvent, MouseEvent } from "react";

import {
  type AxisLabel,
  buildSeriesPlot,
  type ChartDatum,
  type ChartLevel,
  type ChartTrend,
  levelClass,
  levelDash,
  levelZoneClass,
  type PlacedTrend,
  type PlacedXY,
  type RuleMark,
  SELECTED_STROKE_WIDTH,
  SERIES_POINT_RADIUS,
  SERIES_SELECTED_RADIUS,
  type SeriesPlot,
} from "../lib/series-chart-geometry";
import { dateAfterKey, dateNearestX } from "../lib/series-chart-selection";

const AXIS_FONT_SIZE = 12;
const SERIES_STROKE_WIDTH = 2;
const LEVEL_STROKE_WIDTH = 1.5;
const WHOLE_RULE_MARK_LENGTH = 8;
const HALF_RULE_MARK_LENGTH = 4;
const LEVEL_LABEL_INSET = 4;
const LEVEL_LABEL_LIFT = 4;
const TODAY_LABEL_INSET = 3;
const TODAY_LABEL_LIFT = 12;
const TODAY_LABEL_TEXT = "hoy";
const DOT_CLASS = "series-dot";
const SELECTED_DOT_CLASS = "series-dot series-dot-selected";

export type SeriesChartProps = {
  points: readonly ChartDatum[];
  levels: readonly ChartLevel[];
  yMaxAtLeast: number;
  domainStart: string;
  domainEnd: string;
  trend?: ChartTrend;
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
  const plot = buildSeriesPlot(props);
  return (
    <div className="series-chart">
      <TrendCaption trend={plot.trend} />
      <ChartSvg plot={plot} chart={props} />
    </div>
  );
}

function TrendCaption({ trend }: { trend: PlacedTrend | null }) {
  if (trend === null) {
    return null;
  }
  return (
    <p className="series-trend-caption" data-testid="series-trend-label">
      {trend.label}
    </p>
  );
}

function ChartSvg({ plot, chart }: { plot: SeriesPlot; chart: SeriesChartProps }) {
  const dates = plot.points.map((point) => point.date);
  return (
    <div className="series-chart-plot">
      <svg
        className="series-chart-svg"
        viewBox={`0 0 ${plot.width} ${plot.height}`}
        width="100%"
        aria-hidden="true"
        focusable="false"
      >
        <PlotFrame plot={plot} />
        <LevelZones plot={plot} />
        <RuleMarks plot={plot} />
        <AxisLabels labels={plot.yLabels} anchor="end" />
        <TrendBand trend={plot.trend} />
        <LevelLines plot={plot} />
        <SeriesLines plot={plot} />
        <TodayLine plot={plot} />
        <ChartDots plot={plot} chart={chart} />
        <AxisLabels labels={plot.xLabels} anchor="middle" />
      </svg>
      <ChartKeyboard plot={plot} chart={chart} dates={dates} />
    </div>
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

function RuleMarks({ plot }: { plot: SeriesPlot }) {
  return plot.marks.map((mark) => (
    <line
      key={mark.key}
      className="series-rule-mark"
      x1={plot.plotLeft - ruleMarkLength(mark)}
      x2={plot.plotLeft}
      y1={mark.y}
      y2={mark.y}
      strokeWidth={LEVEL_STROKE_WIDTH}
    />
  ));
}

function ruleMarkLength(mark: RuleMark): number {
  return mark.whole ? WHOLE_RULE_MARK_LENGTH : HALF_RULE_MARK_LENGTH;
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
        strokeWidth={SERIES_STROKE_WIDTH}
        strokeLinejoin="round"
      />
    </>
  );
}

function TodayLine({ plot }: { plot: SeriesPlot }) {
  if (plot.trend === null) {
    return null;
  }
  return (
    <>
      <line
        data-testid="series-trend-today"
        className="series-trend-today"
        x1={plot.trend.todayX}
        x2={plot.trend.todayX}
        y1={plot.plotTop}
        y2={plot.plotBottom}
        strokeWidth={LEVEL_STROKE_WIDTH}
      />
      <text
        x={plot.trend.todayX + TODAY_LABEL_INSET}
        y={plot.plotTop + TODAY_LABEL_LIFT}
        fontSize={AXIS_FONT_SIZE}
        className="series-today-label"
      >
        {TODAY_LABEL_TEXT}
      </text>
    </>
  );
}

function PlotFrame({ plot }: { plot: SeriesPlot }) {
  return (
    <rect
      className="series-chart-frame"
      x={plot.plotLeft}
      y={plot.plotTop}
      width={plot.plotRight - plot.plotLeft}
      height={plot.plotBottom - plot.plotTop}
    />
  );
}

function LevelLines({ plot }: { plot: SeriesPlot }) {
  return plot.levels.map((level, index) => (
    <g key={level.label}>
      <line
        data-testid={`series-level-${level.value}`}
        x1={plot.plotLeft}
        x2={plot.plotRight}
        y1={level.y}
        y2={level.y}
        className={levelClass(index)}
        strokeWidth={LEVEL_STROKE_WIDTH}
        strokeDasharray={levelDash(index)}
      />
      <text
        data-testid={`series-level-label-${level.value}`}
        x={plot.plotRight - LEVEL_LABEL_INSET}
        y={level.y - LEVEL_LABEL_LIFT}
        textAnchor="end"
        fontSize={AXIS_FONT_SIZE}
        className="series-level-label"
      >
        {level.label}
      </text>
    </g>
  ));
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

function ChartDots({ plot, chart }: { plot: SeriesPlot; chart: SeriesChartProps }) {
  return plot.points.map((point) => {
    const selected = point.date === chart.selectedDate;
    return (
      <circle
        key={point.date}
        cx={point.x}
        cy={point.y}
        data-testid={`series-point-${point.date}`}
        className={selected ? SELECTED_DOT_CLASS : DOT_CLASS}
        r={selected ? SERIES_SELECTED_RADIUS : SERIES_POINT_RADIUS}
        strokeWidth={selected ? SELECTED_STROKE_WIDTH : 0}
      />
    );
  });
}

function ChartKeyboard(props: {
  plot: SeriesPlot;
  chart: SeriesChartProps;
  dates: readonly string[];
}) {
  return (
    <div
      className="series-chart-keyboard"
      data-testid="series-chart"
      role="slider"
      tabIndex={0}
      aria-label={props.chart.ariaLabel}
      aria-valuemin={0}
      aria-valuemax={lastIndex(props.dates)}
      aria-valuenow={currentIndex(props.dates, props.chart.selectedDate)}
      aria-valuetext={sliderValueText(props.plot, props.chart)}
      aria-describedby={props.chart.describedBy}
      onKeyDown={(event) => onChartKey(event, props.chart, props.dates)}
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
