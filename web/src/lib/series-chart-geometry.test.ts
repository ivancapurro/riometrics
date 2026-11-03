import { describe, expect, test } from "vitest";

import { shiftCalendarDate } from "./calendar-date";
import { ALERT_HEIGHT_CM, EVACUATION_HEIGHT_CM } from "./constants";
import {
  AXIS_FONT_SIZE,
  buildSeriesPlot,
  type ChartBandPoint,
  type ChartDatum,
  LEVEL_LABEL_INSET,
  LEVEL_LABEL_MIN_GAP,
  type PlacedTrend,
  type SeriesPlot,
  type SeriesPlotInput,
  WHOLE_RULE_MARK_LENGTH,
  X_TICK_MIN_SPACING,
} from "./series-chart-geometry";

const TREND_TODAY_DATE = "2026-10-22";
const TREND_MIN_SHARE = 0.3;
const CONSERVATIVE_EM_WIDTH = 0.6;
const PHONE_VIEWPORT_PX = 360;
const SMALL_PHONE_VIEWPORT_PX = 320;
const PAGE_GUTTER_PX = 16;
const MIN_AXIS_FONT_PX = 11;
const PHONE_CHART_MIN_HEIGHT_PX = 220;
const PHONE_CHART_MAX_HEIGHT_PX = 260;
const MIN_Y_LABEL_AIR_PX = 4;
const MAX_Y_LABEL_AIR_PX = 6;

const LEVELS = [
  { value: ALERT_HEIGHT_CM, label: "Alerta 6,50 m" },
  { value: EVACUATION_HEIGHT_CM, label: "Evacuación 7,00 m" },
];

const LOW_DAY: ChartDatum = { date: "2026-10-21", value: 400 };
const HIGH_DAY: ChartDatum = { date: "2026-10-22", value: 550 };

describe("buildSeriesPlot", () => {
  test("the y axis still reaches 7,00 m when every value is below 6,50 m", () => {
    const plot = buildSeriesPlot(
      plotInput({
        points: [
          { date: "2026-10-21", value: 200 },
          { date: "2026-10-22", value: 400 },
        ],
      }),
    );

    expect(plot.yMax).toBeGreaterThanOrEqual(EVACUATION_HEIGHT_CM);
    expect(levelY(plot, EVACUATION_HEIGHT_CM)).toBeLessThan(levelY(plot, ALERT_HEIGHT_CM));
    for (const point of plot.points) {
      expect(point.y).toBeGreaterThan(levelY(plot, ALERT_HEIGHT_CM));
    }
  });

  test("threshold lines and points stay in the plot and axis labels sit below it", () => {
    const plot = buildSeriesPlot(plotInput({ points: [{ date: "2026-10-22", value: 400 }] }));

    for (const level of plot.levels) {
      expect(level.y).toBeGreaterThanOrEqual(plot.plotTop);
      expect(level.y).toBeLessThanOrEqual(plot.plotBottom);
    }
    for (const point of plot.points) {
      expect(point.y).toBeGreaterThanOrEqual(plot.plotTop);
      expect(point.y).toBeLessThanOrEqual(plot.plotBottom);
    }
    for (const label of plot.xLabels) {
      expect(label.y).toBeGreaterThan(plot.plotBottom);
    }
  });

  test("a missing day splits the line and does not add a point", () => {
    const plot = buildSeriesPlot(
      plotInput({
        points: [
          { date: "2026-10-18", value: 400 },
          { date: "2026-10-19", value: 410 },
          { date: "2026-10-21", value: 430 },
          { date: "2026-10-22", value: 440 },
        ],
      }),
    );

    expect(plot.points).toHaveLength(4);
    expect(plot.segments.map((segment) => segment.points.map((point) => point.date))).toEqual([
      ["2026-10-18", "2026-10-19"],
      ["2026-10-21", "2026-10-22"],
    ]);
  });

  test("a value above 7,00 m keeps a margin under the top edge and the evacuation line on the chart", () => {
    const plot = buildSeriesPlot(plotInput({ points: [{ date: "2026-10-22", value: 850 }] }));

    expect(plot.yMax).toBeGreaterThan(850);
    expect(pointY(plot, "2026-10-22")).toBeGreaterThan(plot.plotTop);
    expect(levelY(plot, EVACUATION_HEIGHT_CM)).toBeGreaterThan(plot.plotTop);
    expect(levelY(plot, EVACUATION_HEIGHT_CM)).toBeLessThan(plot.plotBottom);
  });

  test("the lowest and highest values keep a margin from both frame edges", () => {
    const plot = buildSeriesPlot(
      plotInput({ points: [LOW_DAY, HIGH_DAY], levels: [], yMaxAtLeast: 0 }),
    );

    expect(pointY(plot, LOW_DAY.date)).toBeLessThan(plot.plotBottom);
    expect(pointY(plot, HIGH_DAY.date)).toBeGreaterThan(plot.plotTop);
  });
});

describe("trend band", () => {
  const TREND_TODAY = "2026-10-22";
  const TREND_LAST_DAY = "2026-11-01";
  const HISTORY = [
    { date: "2026-10-21", value: 400 },
    { date: TREND_TODAY, value: 410 },
  ];

  test("the band starts at today and runs to the last trend day", () => {
    const plot = buildSeriesPlot(trendInput([trendDay(TREND_TODAY), trendDay(TREND_LAST_DAY)]));
    const outline = trendOf(plot).outline;

    expect(outline[0]?.x).toBe(trendOf(plot).todayX);
    expect(Math.max(...outline.map((point) => point.x))).toBeCloseTo(plot.plotRight);
  });

  test("the upper edge is above the mean line and the lower edge is below it", () => {
    const plot = buildSeriesPlot(trendInput([trendDay(TREND_TODAY), trendDay("2026-10-29")]));
    const { outline, center } = trendOf(plot);
    const pointCount = center.length;

    for (const [index, mean] of center.entries()) {
      expect(outline[index]?.y).toBeLessThan(mean.y);
      expect(outline[2 * pointCount - 1 - index]?.y).toBeGreaterThan(mean.y);
    }
  });

  test("the y axis reaches the top and the bottom of the band", () => {
    const plot = buildSeriesPlot(
      trendInput([{ date: TREND_TODAY, lowerCm: 150, meanCm: 300, upperCm: 820 }]),
    );

    expect(plot.yMax).toBeGreaterThan(820);
    expect(plot.yMin).toBeLessThan(150);
    expect(Math.min(...trendOf(plot).outline.map((point) => point.y))).toBeGreaterThanOrEqual(
      plot.plotTop,
    );
  });

  test("the today line sits inside the plot at today's date", () => {
    const plot = buildSeriesPlot(trendInput([trendDay(TREND_TODAY), trendDay(TREND_LAST_DAY)]));

    expect(trendOf(plot).todayX).toBeGreaterThan(plot.plotLeft);
    expect(trendOf(plot).todayX).toBeLessThan(plot.plotRight);
  });

  test("without a trend the plot has no band", () => {
    const plot = buildSeriesPlot(plotInput({ points: HISTORY }));

    expect(plot.trend).toBeNull();
  });

  test("a trend with no days draws no band", () => {
    const plot = buildSeriesPlot(trendInput([]));

    expect(plot.trend).toBeNull();
  });
});

describe("level zones and rule marks", () => {
  test("the alert zone runs from 6,50 m up to 7,00 m and the evacuation zone from 7,00 m to the top", () => {
    const plot = buildSeriesPlot(plotInput({ points: [LOW_DAY, HIGH_DAY] }));
    const [alert, evacuation] = plot.zones;

    expect(alert?.bottom).toBeCloseTo(levelY(plot, ALERT_HEIGHT_CM));
    expect(alert?.top).toBeCloseTo(levelY(plot, EVACUATION_HEIGHT_CM));
    expect(evacuation?.bottom).toBeCloseTo(levelY(plot, EVACUATION_HEIGHT_CM));
    expect(evacuation?.top).toBe(plot.plotTop);
  });

  test("a mark every 50 cm across the axis range, with whole meters flagged", () => {
    const plot = buildSeriesPlot(plotInput({ points: [LOW_DAY, HIGH_DAY] }));
    const halfMeterSpacing = ((plot.plotBottom - plot.plotTop) * 50) / (plot.yMax - plot.yMin);
    const [first, second, third] = plot.marks;

    expect(second?.y ?? 0).toBeCloseTo((first?.y ?? 0) - halfMeterSpacing);
    expect(third?.y ?? 0).toBeCloseTo((second?.y ?? 0) - halfMeterSpacing);
    expect(plot.marks.find((mark) => mark.key === "450")?.whole).toBe(false);
    expect(plot.marks.find((mark) => mark.key === "500")?.whole).toBe(true);
  });
});

describe("y axis ticks", () => {
  test("4,00 to 5,50 m gets whole-meter marks 4, 5 and 6 m", () => {
    const plot = buildSeriesPlot(
      plotInput({ points: [LOW_DAY, HIGH_DAY], levels: [], yMaxAtLeast: 0 }),
    );

    expect(yLabels(plot)).toEqual(["4\u00A0m", "5\u00A0m", "6\u00A0m"]);
  });

  test("a range that includes 7 m also gets the 7 m mark", () => {
    const plot = buildSeriesPlot(plotInput({ points: [LOW_DAY, HIGH_DAY] }));

    expect(yLabels(plot)).toEqual(["4\u00A0m", "5\u00A0m", "6\u00A0m", "7\u00A0m"]);
    expect(levelY(plot, EVACUATION_HEIGHT_CM)).toBeGreaterThan(plot.plotTop);
  });
});

describe("x axis ticks", () => {
  test("30 days get one tick per week", () => {
    const plot = buildSeriesPlot(plotInput({ domainStart: "2026-09-22" }));

    expect(xLabels(plot)).toEqual(["22/09", "29/09", "06/10", "13/10", "20/10"]);
  });

  test("90 days get one tick per month", () => {
    const plot = buildSeriesPlot(plotInput({ domainStart: "2026-07-24" }));

    expect(xLabels(plot)).toEqual(["ago", "sep", "oct"]);
  });

  test("365 days get a month tick every two months so the labels do not overlap", () => {
    const plot = buildSeriesPlot(plotInput({ domainStart: "2025-10-22" }));

    expect(xLabels(plot)).toEqual(["nov", "ene", "mar", "may", "jul", "sep"]);
    expect(minimumGap(plot.xLabels.map((item) => item.x))).toBeGreaterThanOrEqual(
      X_TICK_MIN_SPACING,
    );
  });
});

describe("level labels", () => {
  test("each label sits on the left inside the plot, above its line", () => {
    const plot = buildSeriesPlot(plotInput({ points: [LOW_DAY, HIGH_DAY] }));

    for (const label of plot.levelLabels) {
      expect(label.x).toBe(plot.plotLeft + LEVEL_LABEL_INSET);
      expect(label.y).toBeLessThan(levelY(plot, label.value));
    }
  });

  test("each label stays inside the viewBox and inside the plot", () => {
    const plot = buildSeriesPlot(plotInput({ points: [LOW_DAY, HIGH_DAY] }));

    for (const label of plot.levelLabels) {
      expect(label.x + estimatedWidth(label.label)).toBeLessThanOrEqual(plot.plotRight);
      expect(label.y - AXIS_FONT_SIZE).toBeGreaterThanOrEqual(0);
      expect(label.y).toBeLessThanOrEqual(plot.height);
    }
  });

  test("labels keep at least the minimum gap when their lines are almost on top of each other", () => {
    const plot = buildSeriesPlot(
      plotInput({
        levels: [
          { value: ALERT_HEIGHT_CM, label: "Alerta 6,50 m" },
          { value: ALERT_HEIGHT_CM + 2, label: "Otro nivel" },
        ],
      }),
    );

    expect(minimumGap(sortedBaselines(plot))).toBeGreaterThanOrEqual(LEVEL_LABEL_MIN_GAP);
  });
});

describe("trend share of the width", () => {
  test("the 14 day trend takes 30% of the data width, its minimum share", () => {
    const plot = buildSeriesPlot(trendInput(trendDays(15)));
    const dataWidth = plot.plotRight - plot.plotLeft;
    const trendWidth = plot.plotRight - trendOf(plot).todayX;

    expect(trendWidth / dataWidth).toBeCloseTo(TREND_MIN_SHARE, 9);
  });

  test("x axis labels stay apart across the history and the trend", () => {
    const plot = buildSeriesPlot(trendInput(trendDays(15)));

    expect(minimumGap(plot.xLabels.map((item) => item.x))).toBeGreaterThanOrEqual(
      X_TICK_MIN_SPACING,
    );
  });
});

describe("y axis air", () => {
  test("y labels keep 4 to 6 px of air before the rule mark they name", () => {
    const plot = buildSeriesPlot(plotInput({ points: [LOW_DAY, HIGH_DAY], levels: [] }));
    const markStart = plot.plotLeft - WHOLE_RULE_MARK_LENGTH;

    for (const label of plot.yLabels) {
      expect(markStart - label.x).toBeGreaterThanOrEqual(MIN_Y_LABEL_AIR_PX);
      expect(markStart - label.x).toBeLessThanOrEqual(MAX_Y_LABEL_AIR_PX);
    }
  });
});

describe("rendered size", () => {
  test("on a 360 px phone the chart is 220 to 260 px tall", () => {
    const plot = buildSeriesPlot(plotInput());
    const heightPx = plot.height * renderedScale(plot, PHONE_VIEWPORT_PX);

    expect(heightPx).toBeGreaterThanOrEqual(PHONE_CHART_MIN_HEIGHT_PX);
    expect(heightPx).toBeLessThanOrEqual(PHONE_CHART_MAX_HEIGHT_PX);
  });

  test("the axis text renders at least 11 px on a 320 px phone", () => {
    const plot = buildSeriesPlot(plotInput());

    expect(AXIS_FONT_SIZE * renderedScale(plot, SMALL_PHONE_VIEWPORT_PX)).toBeGreaterThanOrEqual(
      MIN_AXIS_FONT_PX,
    );
  });
});

function renderedScale(plot: SeriesPlot, viewportPx: number): number {
  return (viewportPx - 2 * PAGE_GUTTER_PX) / plot.width;
}

function estimatedWidth(text: string): number {
  return text.length * AXIS_FONT_SIZE * CONSERVATIVE_EM_WIDTH;
}

function sortedBaselines(plot: SeriesPlot): number[] {
  return plot.levelLabels.map((label) => label.y).sort((left, right) => left - right);
}

function trendDays(count: number): ChartBandPoint[] {
  return Array.from({ length: count }, (_item, index) =>
    trendDay(shiftCalendarDate(TREND_TODAY_DATE, index)),
  );
}

function plotInput(overrides: Partial<SeriesPlotInput> = {}): SeriesPlotInput {
  return {
    points: [{ date: "2026-10-22", value: 400 }],
    levels: LEVELS,
    yMaxAtLeast: EVACUATION_HEIGHT_CM,
    domainStart: "2026-09-22",
    domainEnd: "2026-10-22",
    ...overrides,
  };
}

const TREND_LABEL = "Tendencia del INA (Corrientes), emitida el 22/10";

function trendDay(date: string): ChartBandPoint {
  return { date, lowerCm: 400, meanCm: 450, upperCm: 500 };
}

function trendInput(days: readonly ChartBandPoint[]): SeriesPlotInput {
  const last = days[days.length - 1];
  return plotInput({
    points: [
      { date: "2026-10-21", value: 400 },
      { date: "2026-10-22", value: 410 },
    ],
    domainEnd: last?.date ?? "2026-10-22",
    trend: { todayDate: "2026-10-22", points: days, label: TREND_LABEL },
  });
}

function trendOf(plot: SeriesPlot): PlacedTrend {
  if (plot.trend === null) {
    throw new Error("missing trend band");
  }
  return plot.trend;
}

function yLabels(plot: SeriesPlot): string[] {
  return plot.yLabels.map((item) => item.label);
}

function xLabels(plot: SeriesPlot): string[] {
  return plot.xLabels.map((item) => item.label);
}

function minimumGap(positions: readonly number[]): number {
  const gaps = positions.slice(1).map((position, index) => position - (positions[index] ?? 0));
  return Math.min(...gaps);
}

function levelY(plot: SeriesPlot, value: number): number {
  const level = plot.levels.find((item) => item.value === value);
  if (level === undefined) {
    throw new Error(`missing level ${value}`);
  }
  return level.y;
}

function pointY(plot: SeriesPlot, date: string): number {
  const point = plot.points.find((item) => item.date === date);
  if (point === undefined) {
    throw new Error(`missing point ${date}`);
  }
  return point.y;
}
