"use client";

import type { ReactElement } from "react";
import type { PrefecturaHistoryDays } from "../lib/constants";
import type { PrefecturaHistorySeries } from "../lib/prefectura-history";
import {
  buildPrefecturaPlot,
  PLOT_PAD_LEFT,
  PLOT_PAD_RIGHT,
} from "../lib/prefectura-history-geometry";
import { AXIS_FONT_SIZE, LEVEL_LABEL_FONT_SIZE } from "../lib/series-chart-geometry";
import { useElementWidth } from "./use-element-width";

const DOT_RADIUS = 3;
const Y_LABEL_X = 2;
const Y_LABEL_DY = 4;
const LEVEL_LABEL_INSET = 2;
const LEVEL_LABEL_DY = 4;
const X_TICK_BOTTOM_PAD = 6;

export type PrefecturaHistoryChartProps = {
  series: PrefecturaHistorySeries;
  days: PrefecturaHistoryDays;
  now: () => Date;
};

export function PrefecturaHistoryChart({
  series,
  days,
  now,
}: PrefecturaHistoryChartProps): ReactElement | null {
  const { ref, width } = useElementWidth();
  const plot = buildPrefecturaPlot({
    points: series.points,
    levels: series.levels,
    days,
    now: now(),
    width,
  });
  const plotRightX = plot.width - PLOT_PAD_RIGHT;

  return (
    <div className="prefectura-history-chart" ref={ref} data-testid="prefectura-history-chart">
      <svg
        viewBox={`0 0 ${plot.width} ${plot.height}`}
        width="100%"
        role="img"
        aria-label={`Lecturas de Prefectura Naval (${days} días)`}
      >
        {plot.yMarks.map((mark) => (
          <g key={mark.label}>
            <line
              className="prefectura-history-grid"
              x1={PLOT_PAD_LEFT}
              x2={plotRightX}
              y1={mark.y}
              y2={mark.y}
            />
            <text
              className="prefectura-history-axis-label"
              x={Y_LABEL_X}
              y={mark.y + Y_LABEL_DY}
              fontSize={AXIS_FONT_SIZE}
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
              x2={plotRightX}
              y1={level.y}
              y2={level.y}
            />
            <text
              className={`prefectura-history-level-label-${level.kind}`}
              x={plotRightX - LEVEL_LABEL_INSET}
              y={level.y - LEVEL_LABEL_DY}
              textAnchor="end"
              fontSize={LEVEL_LABEL_FONT_SIZE}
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
            fontSize={AXIS_FONT_SIZE}
          >
            {tick.label}
          </text>
        ))}
      </svg>
    </div>
  );
}
