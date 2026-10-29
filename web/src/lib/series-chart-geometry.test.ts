import { describe, expect, test } from "vitest";

import { ALERT_HEIGHT_CM, EVACUATION_HEIGHT_CM } from "./constants";
import { buildSeriesPlot, type SeriesPlot } from "./series-chart-geometry";

const LEVELS = [
  { value: ALERT_HEIGHT_CM, label: "Alerta 6,50 m" },
  { value: EVACUATION_HEIGHT_CM, label: "Evacuación 7,00 m" },
];

describe("buildSeriesPlot", () => {
  test("the y axis still reaches 7,00 m when every value is below 6,50 m", () => {
    const plot = buildSeriesPlot({
      points: [
        { date: "2026-10-21", value: 200 },
        { date: "2026-10-22", value: 400 },
      ],
      levels: LEVELS,
      yMaxAtLeast: EVACUATION_HEIGHT_CM,
      domainStart: "2026-09-22",
      domainEnd: "2026-10-22",
    });

    expect(plot.yMax).toBeGreaterThanOrEqual(EVACUATION_HEIGHT_CM);
    expect(levelY(plot, EVACUATION_HEIGHT_CM)).toBeLessThan(levelY(plot, ALERT_HEIGHT_CM));
    for (const point of plot.points) {
      expect(point.y).toBeGreaterThan(levelY(plot, ALERT_HEIGHT_CM));
    }
  });

  test("threshold lines and points stay in the plot and axis labels sit below it", () => {
    const plot = buildSeriesPlot({
      points: [{ date: "2026-10-22", value: 400 }],
      levels: LEVELS,
      yMaxAtLeast: EVACUATION_HEIGHT_CM,
      domainStart: "2026-09-22",
      domainEnd: "2026-10-22",
    });

    for (const level of plot.levels) {
      expect(level.y).toBeGreaterThanOrEqual(plot.plotTop);
      expect(level.y).toBeLessThanOrEqual(plot.plotBottom);
    }
    for (const point of plot.points) {
      expect(point.y).toBeGreaterThanOrEqual(plot.plotTop);
      expect(point.y).toBeLessThanOrEqual(plot.plotBottom);
    }
    expect(plot.axisLabelY).toBeGreaterThan(plot.plotBottom);
  });

  test("a missing day splits the line and does not add a point", () => {
    const plot = buildSeriesPlot({
      points: [
        { date: "2026-10-18", value: 400 },
        { date: "2026-10-19", value: 410 },
        { date: "2026-10-21", value: 430 },
        { date: "2026-10-22", value: 440 },
      ],
      levels: LEVELS,
      yMaxAtLeast: EVACUATION_HEIGHT_CM,
      domainStart: "2026-09-22",
      domainEnd: "2026-10-22",
    });

    expect(plot.points).toHaveLength(4);
    expect(plot.segments.map((segment) => segment.points.map((point) => point.date))).toEqual([
      ["2026-10-18", "2026-10-19"],
      ["2026-10-21", "2026-10-22"],
    ]);
  });

  test("a value above 7,00 m keeps the evacuation line on the chart", () => {
    const plot = buildSeriesPlot({
      points: [{ date: "2026-10-22", value: 850 }],
      levels: LEVELS,
      yMaxAtLeast: EVACUATION_HEIGHT_CM,
      domainStart: "2026-09-22",
      domainEnd: "2026-10-22",
    });

    expect(plot.yMax).toBe(850);
    expect(levelY(plot, EVACUATION_HEIGHT_CM)).toBeGreaterThan(plot.plotTop);
    expect(levelY(plot, EVACUATION_HEIGHT_CM)).toBeLessThan(plot.plotBottom);
  });
});

function levelY(plot: SeriesPlot, value: number): number {
  const level = plot.levels.find((item) => item.value === value);
  if (level === undefined) {
    throw new Error(`missing level ${value}`);
  }
  return level.y;
}
