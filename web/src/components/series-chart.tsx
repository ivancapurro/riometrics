import type { KeyboardEvent, MouseEvent } from "react";

import {
  buildSeriesPlot,
  type ChartDatum,
  type ChartLevel,
  levelColor,
  type PlacedDatum,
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
    <span
      className="history-level-swatch"
      style={{ background: levelColor(index) }}
      aria-hidden="true"
    />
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
      <ChartPointButtons plot={plot} chart={chart} />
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
      strokeDasharray="5 4"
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
      r={point.date === chart.selectedDate ? SERIES_SELECTED_RADIUS : SERIES_POINT_RADIUS}
      fill={SERIES_LINE_COLOR}
      stroke={point.date === chart.selectedDate ? "#1c1c1c" : SERIES_LINE_COLOR}
      strokeWidth={point.date === chart.selectedDate ? 2 : 0}
    />
  ));
}

function ChartKeyboard(props: {
  plot: SeriesPlot;
  chart: SeriesChartProps;
  dates: readonly string[];
}) {
  return (
    <button
      type="button"
      className="series-chart-keyboard"
      data-testid="series-chart"
      aria-label={keyboardLabel(props.plot, props.chart)}
      onKeyDown={(event) => onChartKey(event, props.chart, props.dates)}
      onClick={(event) => selectBackground(event, props.plot, props.chart.onSelectDate)}
    />
  );
}

function ChartPointButtons({ plot, chart }: { plot: SeriesPlot; chart: SeriesChartProps }) {
  return plot.points.map((point) => (
    <ChartPointButton
      key={point.date}
      point={point}
      width={plot.width}
      height={plot.height}
      label={chart.pointLabel(point)}
      onSelectDate={chart.onSelectDate}
    />
  ));
}

function ChartPointButton(props: {
  point: PlacedDatum;
  width: number;
  height: number;
  label: string;
  onSelectDate: (date: string) => void;
}) {
  return (
    <button
      type="button"
      className="series-chart-point"
      data-testid={`series-point-${props.point.date}`}
      style={pointStyle(props.point, props.width, props.height)}
      aria-label={props.label}
      tabIndex={-1}
      onClick={() => props.onSelectDate(props.point.date)}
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
  event: KeyboardEvent<HTMLButtonElement>,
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
  event: MouseEvent<HTMLButtonElement>,
  plot: SeriesPlot,
  onSelectDate: (date: string) => void,
): void {
  const date = dateAt(event.currentTarget, event.clientX, plot);
  if (date !== null) {
    onSelectDate(date);
  }
}

function dateAt(current: HTMLButtonElement, clientX: number, plot: SeriesPlot): string | null {
  const x = viewBoxX(current, clientX, plot.width);
  if (x === null) {
    return null;
  }
  return dateNearestX(plot.points, x);
}

function viewBoxX(current: HTMLButtonElement, clientX: number, width: number): number | null {
  const rect = current.getBoundingClientRect();
  if (rect.width <= 0) {
    return null;
  }
  return ((clientX - rect.left) / rect.width) * width;
}

function keyboardLabel(plot: SeriesPlot, chart: SeriesChartProps): string {
  const selected = plot.points.find((point) => point.date === chart.selectedDate);
  if (selected === undefined) {
    return chart.ariaLabel;
  }
  return chart.pointLabel(selected);
}

function pointStyle(
  point: PlacedDatum,
  width: number,
  height: number,
): { left: string; top: string } {
  return { left: `${(point.x / width) * 100}%`, top: `${(point.y / height) * 100}%` };
}

function polylinePoints(points: readonly PlacedDatum[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}
