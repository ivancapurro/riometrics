import type { KeyboardEvent, MouseEvent } from "react";

import {
  buildSeriesPlot,
  type ChartDatum,
  type ChartLevel,
  levelColor,
  levelDash,
  type PlacedDatum,
  SELECTED_STROKE_COLOR,
  SELECTED_STROKE_WIDTH,
  SERIES_LINE_COLOR,
  SERIES_POINT_RADIUS,
  SERIES_SELECTED_RADIUS,
  type SeriesPlot,
} from "../lib/series-chart-geometry";
import { dateAfterKey, dateNearestX } from "../lib/series-chart-selection";

const AXIS_FONT_SIZE = 12;
const SERIES_STROKE_WIDTH = 2;
const LEVEL_STROKE_WIDTH = 1.5;

export type SeriesChartProps = {
  points: readonly ChartDatum[];
  levels: readonly ChartLevel[];
  yMaxAtLeast: number;
  domainStart: string;
  domainEnd: string;
  formatDate: (date: string) => string;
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
      <LevelLegend levels={plot.levels} />
      <ChartSvg plot={plot} chart={props} />
    </div>
  );
}

function LevelLegend({ levels }: { levels: SeriesPlot["levels"] }) {
  return (
    <ul className="history-levels">
      {levels.map((level, index) => (
        <li key={level.label} className="history-level">
          <LevelSwatch index={index} />
          {level.label}
        </li>
      ))}
    </ul>
  );
}

function LevelSwatch({ index }: { index: number }) {
  return (
    <svg className="history-level-swatch" viewBox="0 0 16 8" aria-hidden="true">
      <line
        x1="0"
        y1="4"
        x2="16"
        y2="4"
        stroke={levelColor(index)}
        strokeWidth="2"
        strokeDasharray={levelDash(index)}
      />
    </svg>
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
        style={{ aspectRatio: `${plot.width} / ${plot.height}` }}
        aria-hidden="true"
        focusable="false"
      >
        <PlotFrame plot={plot} />
        <LevelLines plot={plot} />
        <SeriesLines plot={plot} />
        <ChartDots plot={plot} chart={chart} />
        <AxisDates plot={plot} chart={chart} />
      </svg>
      <ChartKeyboard plot={plot} chart={chart} dates={dates} />
    </div>
  );
}

function PlotFrame({ plot }: { plot: SeriesPlot }) {
  return (
    <rect
      x={plot.plotLeft}
      y={plot.plotTop}
      width={plot.plotRight - plot.plotLeft}
      height={plot.plotBottom - plot.plotTop}
      fill="#ffffff"
      stroke="#d5dde3"
    />
  );
}

function LevelLines({ plot }: { plot: SeriesPlot }) {
  return plot.levels.map((level, index) => (
    <line
      key={level.label}
      data-testid={`series-level-${level.value}`}
      x1={plot.plotLeft}
      x2={plot.plotRight}
      y1={level.y}
      y2={level.y}
      stroke={levelColor(index)}
      strokeWidth={LEVEL_STROKE_WIDTH}
      strokeDasharray={levelDash(index)}
    />
  ));
}

function SeriesLines({ plot }: { plot: SeriesPlot }) {
  return plot.segments.map((segment) => (
    <polyline
      key={segment.key}
      data-testid="series-segment"
      points={polylinePoints(segment.points)}
      fill="none"
      stroke={SERIES_LINE_COLOR}
      strokeWidth={SERIES_STROKE_WIDTH}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ));
}

function ChartDots({ plot, chart }: { plot: SeriesPlot; chart: SeriesChartProps }) {
  return plot.points.map((point) => (
    <circle
      key={point.date}
      cx={point.x}
      cy={point.y}
      data-testid={`series-point-${point.date}`}
      r={point.date === chart.selectedDate ? SERIES_SELECTED_RADIUS : SERIES_POINT_RADIUS}
      fill={SERIES_LINE_COLOR}
      stroke={point.date === chart.selectedDate ? SELECTED_STROKE_COLOR : SERIES_LINE_COLOR}
      strokeWidth={point.date === chart.selectedDate ? SELECTED_STROKE_WIDTH : 0}
    />
  ));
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

function AxisDates({ plot, chart }: { plot: SeriesPlot; chart: SeriesChartProps }) {
  return (
    <>
      <AxisDate
        x={plot.plotLeft}
        y={plot.axisLabelY}
        anchor="start"
        label={chart.formatDate(chart.domainStart)}
      />
      <AxisDate
        x={plot.plotRight}
        y={plot.axisLabelY}
        anchor="end"
        label={chart.formatDate(chart.domainEnd)}
      />
    </>
  );
}

function AxisDate(props: { x: number; y: number; anchor: "start" | "end"; label: string }) {
  return (
    <text
      x={props.x}
      y={props.y}
      textAnchor={props.anchor}
      fontSize={AXIS_FONT_SIZE}
      fill="#3f3f3f"
    >
      {props.label}
    </text>
  );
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

function polylinePoints(points: readonly PlacedDatum[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}
