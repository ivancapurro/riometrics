"use client";

import type { ReactElement } from "react";
import type { PrefecturaHistoryDays } from "../lib/constants";
import type { PrefecturaHistorySeries } from "../lib/prefectura-history";
import {
  buildPrefecturaPlot,
  PLOT_PAD_LEFT,
  PREFECTURA_AXIS_FONT_SIZE,
  PREFECTURA_LEVEL_FONT_SIZE,
} from "../lib/prefectura-history-geometry";
import { useElementHeight, useElementWidth } from "./use-element-width";

const DOT_RADIUS = 3;
const Y_LABEL_X = 2;
const Y_LABEL_DY = 4;
const X_TICK_BOTTOM_PAD = 6;

const DEFAULT_CHART_TEST_ID = "prefectura-history-chart";

export type PrefecturaHistoryChartProps = {
  series: PrefecturaHistorySeries;
  days: PrefecturaHistoryDays;
  now: () => Date;
  ariaLabel?: string;
  testId?: string;
};

export function PrefecturaHistoryChart({
  series,
  days,
  now,
  ariaLabel,
  testId,
}: PrefecturaHistoryChartProps): ReactElement | null {
  const { ref, width } = useElementWidth();
  const room = useElementHeight();
  const plot = buildPrefecturaPlot({
    points: series.points,
    levels: series.levels,
    days,
    now: now(),
    width,
    room: room.height,
  });

  return (
    <div
      className="prefectura-history-chart"
      ref={ref}
      data-testid={testId ?? DEFAULT_CHART_TEST_ID}
    >
      <div className="prefectura-history-canvas" ref={room.ref}>
        <svg
          viewBox={`0 0 ${plot.width} ${plot.height}`}
          width="100%"
          role="img"
          aria-label={ariaLabel ?? `Lecturas de Prefectura Naval (${days} días)`}
        >
          {plot.yMarks.map((mark) => (
            <g key={`${mark.label}-${mark.y}`}>
              <line
                className="prefectura-history-grid"
                x1={PLOT_PAD_LEFT}
                x2={plot.plotRight}
                y1={mark.y}
                y2={mark.y}
              />
              <text
                className="prefectura-history-axis-label"
                x={Y_LABEL_X}
                y={mark.y + Y_LABEL_DY}
                fontSize={PREFECTURA_AXIS_FONT_SIZE}
              >
                {mark.label}
              </text>
            </g>
          ))}

          {plot.levels.map((level) => (
            <g key={level.kind}>
              <line
                className={`prefectura-history-level-${level.kind}`}
                x1={PLOT_PAD_LEFT}
                x2={plot.plotRight}
                y1={level.y}
                y2={level.y}
              />
              <text
                className={`prefectura-history-level-label-${level.kind}`}
                x={level.x}
                y={level.labelY}
                textAnchor="start"
                fontSize={PREFECTURA_LEVEL_FONT_SIZE}
              >
                {level.label}
              </text>
            </g>
          ))}

          {plot.segments.map((segment) => (
            <polyline
              key={segment.pointsAttr}
              className="prefectura-history-line"
              fill="none"
              points={segment.pointsAttr}
            />
          ))}

          {plot.points.map((point) => (
            <circle
              key={point.observedAt.toISOString()}
              className="prefectura-history-dot"
              cx={point.x}
              cy={point.y}
              r={DOT_RADIUS}
            >
              <title>{point.titleText}</title>
            </circle>
          ))}

          {plot.xTicks.map((tick) => (
            <text
              key={`${tick.x}-${tick.label}`}
              className="prefectura-history-axis-label"
              x={tick.x}
              y={plot.height - X_TICK_BOTTOM_PAD}
              textAnchor={tick.anchor}
              fontSize={PREFECTURA_AXIS_FONT_SIZE}
            >
              {tick.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
