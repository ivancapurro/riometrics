import { describe, expect, test } from "vitest";
import type { PrefecturaHistoryPoint } from "./prefectura-history";
import {
  buildPrefecturaPlot,
  PLOT_PAD_LEFT,
  PREFECTURA_AXIS_FONT_SIZE,
  type PrefecturaPlotTick,
} from "./prefectura-history-geometry";
import { LEVEL_LABEL_CHAR_EM } from "./series-chart-geometry";

const NOW = new Date("2026-11-11T15:00:00.000Z");
const DOT_DIAMETER_PX = 6;
const REAL_NOW = new Date("2026-12-04T15:00:00.000Z"); // 12:00 ART

function buildReal18hPoints(): PrefecturaHistoryPoint[] {
  const readings: Array<[string, number, number | null, number | null]> = [
    ["2026-12-03T14:00:00-03:00", 651, null, null],
    ["2026-12-03T16:00:00-03:00", 652, 650, 700],
    ["2026-12-03T18:00:00-03:00", 652, 650, 700],
    ["2026-12-03T20:00:00-03:00", 652, 650, 700],
    ["2026-12-03T22:00:00-03:00", 652, 650, 700],
    ["2026-12-04T00:00:00-03:00", 652, 650, 700],
    ["2026-12-04T02:00:00-03:00", 652, 650, 700],
    ["2026-12-04T04:00:00-03:00", 652, 650, 700],
    ["2026-12-04T06:00:00-03:00", 652, 650, 700],
    ["2026-12-04T08:00:00-03:00", 652, 650, 700],
  ];
  return readings.map(([iso, cm, alertCm, evacuationCm]) =>
    buildPoint(iso, cm, { alertCm, evacuationCm }),
  );
}

function buildPoint(
  observedAtIso: string,
  centimeters: number,
  overrides: Partial<PrefecturaHistoryPoint> = {},
): PrefecturaHistoryPoint {
  return {
    observedAt: new Date(observedAtIso),
    centimeters,
    alertCm: null,
    evacuationCm: null,
    ...overrides,
  };
}

describe("buildPrefecturaPlot", () => {
  test("positions points linearly by real timestamp rather than snapping to daily midnight", () => {
    // Arrange
    const p1 = buildPoint("2026-11-10T09:00:00.000Z", 300); // 06:00 ART
    const p2 = buildPoint("2026-11-10T15:00:00.000Z", 320); // 12:00 ART (+6h)
    const p3 = buildPoint("2026-11-11T03:00:00.000Z", 340); // 00:00 ART (+12h)

    // Act
    const plot = buildPrefecturaPlot({
      points: [p1, p2, p3],
      levels: { alertCm: null, evacuationCm: null },
      days: 7,
      now: NOW,
    });

    // Assert
    expect(plot.points).toHaveLength(3);
    const [pt1, pt2, pt3] = plot.points;
    expect(pt1).toBeDefined();
    expect(pt2).toBeDefined();
    expect(pt3).toBeDefined();
    const dx12 = (pt2?.x ?? 0) - (pt1?.x ?? 0);
    const dx23 = (pt3?.x ?? 0) - (pt2?.x ?? 0);
    expect(dx12).toBeGreaterThan(0);
    expect(dx23).toBeCloseTo(dx12 * 2, 1);
    expect(pt2?.titleText).toContain("3,20");
    expect(pt2?.titleText).toContain("10/11 12:00");
  });

  test("breaks segments when consecutive readings are > 6 h apart and keeps segments for <= 6 h", () => {
    // Arrange
    const points = [
      buildPoint("2026-11-10T06:00:00.000Z", 300),
      buildPoint("2026-11-10T12:00:00.000Z", 310), // +6h -> same segment
      buildPoint("2026-11-10T18:01:00.000Z", 320), // +6h 1m -> new segment
      buildPoint("2026-11-10T21:00:00.000Z", 330), // +2h 59m -> same segment
    ];

    // Act
    const plot = buildPrefecturaPlot({
      points,
      levels: { alertCm: null, evacuationCm: null },
      days: 7,
      now: NOW,
    });

    // Assert
    expect(plot.segments).toHaveLength(2);
  });

  test("plots Prefectura alert and evacuation lines only when non-null", () => {
    // Arrange
    const points = [
      buildPoint("2026-11-10T12:00:00.000Z", 300),
      buildPoint("2026-11-11T12:00:00.000Z", 320),
    ];

    // Act
    const withBoth = buildPrefecturaPlot({
      points,
      levels: { alertCm: 650, evacuationCm: 700 },
      days: 7,
      now: NOW,
    });
    const withAlertOnly = buildPrefecturaPlot({
      points,
      levels: { alertCm: 650, evacuationCm: null },
      days: 7,
      now: NOW,
    });
    const withNeither = buildPrefecturaPlot({
      points,
      levels: { alertCm: null, evacuationCm: null },
      days: 7,
      now: NOW,
    });

    // Assert
    expect(withBoth.levels).toHaveLength(2);
    expect(withAlertOnly.levels).toHaveLength(1);
    expect(withAlertOnly.levels[0]?.kind).toBe("alert");
    expect(withNeither.levels).toHaveLength(0);
  });

  test("fills the room it is given and never drops under its usual height", () => {
    // Arrange
    const input = {
      points: [
        buildPoint("2026-11-10T12:00:00.000Z", 300),
        buildPoint("2026-11-11T12:00:00.000Z", 320),
      ],
      levels: { alertCm: 650, evacuationCm: 700 },
      days: 7 as const,
      now: NOW,
      width: 446,
    };

    // Act
    const usual = buildPrefecturaPlot(input);
    const cramped = buildPrefecturaPlot({ ...input, room: usual.height - 100 });
    const roomy = buildPrefecturaPlot({ ...input, room: usual.height + 157 });

    // Assert
    expect(cramped.height).toBe(usual.height);
    expect(roomy.height).toBe(usual.height + 157);
    expect(roomy.width).toBe(usual.width);
    const lowestMark = Math.max(...roomy.yMarks.map((mark) => mark.y));
    expect(roomy.height - lowestMark).toBe(
      usual.height - Math.max(...usual.yMarks.map((mark) => mark.y)),
    );
  });

  test("clamps container width and anchors the last x-axis tick at end so it stays inside the plot", () => {
    // Arrange
    const points = [
      buildPoint("2026-11-10T12:00:00.000Z", 300),
      buildPoint("2026-11-11T12:00:00.000Z", 320),
    ];

    // Act
    const narrow = buildPrefecturaPlot({
      points,
      levels: { alertCm: null, evacuationCm: null },
      days: 7,
      now: NOW,
      width: 240,
    });
    const wide = buildPrefecturaPlot({
      points,
      levels: { alertCm: null, evacuationCm: null },
      days: 7,
      now: NOW,
      width: 600,
    });

    // Assert
    expect(narrow.width).toBe(288);
    expect(wide.width).toBe(600);
    expect(wide.xTicks[0]?.anchor).toBe("start");
    expect(wide.xTicks.slice(1, -1).every((tick) => tick.anchor === "middle")).toBe(true);
    expect(wide.xTicks[wide.xTicks.length - 1]?.anchor).toBe("end");
  });

  test.each([
    { days: 7 as const, width: 328 },
    { days: 7 as const, width: 640 },
    { days: 30 as const, width: 328 },
    { days: 30 as const, width: 640 },
  ])(
    "spreads 18h sparse readings across the plot for $days d at width $width",
    ({ days, width }) => {
      // Arrange
      const points = buildReal18hPoints();

      // Act
      const plot = buildPrefecturaPlot({
        points,
        levels: { alertCm: 650, evacuationCm: 700 },
        days,
        now: REAL_NOW,
        width,
      });

      // Assert
      for (let i = 1; i < plot.points.length; i += 1) {
        const prev = plot.points[i - 1];
        const curr = plot.points[i];
        expect((curr?.x ?? 0) - (prev?.x ?? 0)).toBeGreaterThan(DOT_DIAMETER_PX);
      }
      expect(plot.points[0]?.x).toBeCloseTo(PLOT_PAD_LEFT, 1);
      expect(plot.points[plot.points.length - 1]?.x).toBeCloseTo(plot.plotRight, 1);
    },
  );

  test("places level labels outside the plot area so they never intersect any point box", () => {
    // Arrange
    const points = buildReal18hPoints();

    // Act
    const plot = buildPrefecturaPlot({
      points,
      levels: { alertCm: 650, evacuationCm: 700 },
      days: 7,
      now: REAL_NOW,
      width: 328,
    });

    // Assert
    const maxPointRight = Math.max(...plot.points.map((p) => p.x + DOT_DIAMETER_PX / 2));
    for (const level of plot.levels) {
      expect(level.x).toBeGreaterThan(maxPointRight);
      expect(level.x).toBeLessThan(plot.width);
    }
  });

  test("formats distinct ART time ticks for sub-48h spans within svg bounds", () => {
    // Arrange
    const points = buildReal18hPoints();

    // Act
    const plot = buildPrefecturaPlot({
      points,
      levels: { alertCm: 650, evacuationCm: 700 },
      days: 7,
      now: REAL_NOW,
      width: 328,
    });

    // Assert
    const labels = plot.xTicks.map((t) => t.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels[0]).toBe("03/12 14:00");
    expect(labels[labels.length - 1]).toBe("04/12 08:00");
    for (const tick of plot.xTicks) {
      expect(tick.x).toBeGreaterThanOrEqual(PLOT_PAD_LEFT);
      expect(tick.x).toBeLessThanOrEqual(plot.plotRight);
    }
  });

  test("the uppermost y label stays the high end of the scale at narrow and wide widths", () => {
    const points = [
      buildPoint("2026-12-07T15:00:00.000Z", 554),
      buildPoint("2026-12-13T15:00:00.000Z", 548),
    ];
    const levels = { alertCm: 520, evacuationCm: 570 };
    const now = new Date("2026-12-14T15:00:00.000Z");

    for (const width of [314, 429]) {
      const plot = buildPrefecturaPlot({ points, levels, days: 7, now, width });
      const byHeight = [...plot.yMarks].sort((a, b) => a.y - b.y);
      expect(byHeight.map((mark) => mark.label)).toEqual(["5,9 m", "5,5 m", "5,0 m"]);
      expect(byHeight[0]?.y).toBeGreaterThanOrEqual(PREFECTURA_AXIS_FONT_SIZE);
    }
  });

  test("handles 0 points, 1 point, and readings above alert/evacuation", () => {
    // Arrange & Act
    const empty = buildPrefecturaPlot({
      points: [],
      levels: { alertCm: null, evacuationCm: null },
      days: 7,
      now: REAL_NOW,
    });
    const single = buildPrefecturaPlot({
      points: [buildPoint("2026-12-04T11:00:00.000Z", 720)],
      levels: { alertCm: 650, evacuationCm: 700 },
      days: 7,
      now: REAL_NOW,
    });

    // Assert
    expect(empty.points).toHaveLength(0);
    expect(empty.yMarks).toHaveLength(3);
    expect(Number.isFinite(empty.yMarks[0]?.y)).toBe(true);
    expect(empty.xTicks.length).toBeGreaterThanOrEqual(2);

    expect(single.points).toHaveLength(1);
    const onlyPoint = single.points[0];
    expect(Number.isFinite(onlyPoint?.x)).toBe(true);
    expect(onlyPoint?.x).toBeCloseTo((PLOT_PAD_LEFT + single.plotRight) / 2, 1);
    const evacuationLevel = single.levels.find((l) => l.kind === "evacuation");
    expect(onlyPoint?.y ?? 0).toBeLessThan(evacuationLevel?.y ?? 0);
  });

  test("keeps dd/MM ticks for 30d data covering the full 30d window", () => {
    // Arrange
    const start = new Date("2026-11-04T15:00:00.000Z");
    const points = [
      buildPoint(start.toISOString(), 310),
      buildPoint("2026-11-19T15:00:00.000Z", 350),
      buildPoint(REAL_NOW.toISOString(), 390),
    ];

    // Act
    const plot = buildPrefecturaPlot({
      points,
      levels: { alertCm: 650, evacuationCm: 700 },
      days: 30,
      now: REAL_NOW,
      width: 640,
    });

    // Assert
    expect(plot.points[0]?.x).toBeCloseTo(PLOT_PAD_LEFT, 1);
    expect(plot.points[2]?.x).toBeCloseTo(plot.plotRight, 1);
    expect(plot.xTicks[0]?.label).toBe("04/11");
    expect(plot.xTicks[plot.xTicks.length - 1]?.label).toBe("04/12");
  });

  test.each([
    { spanHours: 18, width: 328 },
    { spanHours: 18, width: 640 },
    { spanHours: 47, width: 328 },
    { spanHours: 47, width: 640 },
    { spanHours: 49, width: 328 },
    { spanHours: 49, width: 640 },
    { spanHours: 72, width: 328 },
    { spanHours: 72, width: 640 },
    { spanHours: 95, width: 328 },
    { spanHours: 95, width: 640 },
    { spanHours: 97, width: 328 },
    { spanHours: 97, width: 640 },
    { spanHours: 7 * 24, width: 328 },
    { spanHours: 7 * 24, width: 640 },
    { spanHours: 30 * 24, width: 328 },
    { spanHours: 30 * 24, width: 640 },
  ])(
    "produces unique, unambiguous, non-overlapping xTicks for $spanHours h at width $width",
    ({ spanHours, width }) => {
      // Arrange
      const endMs = REAL_NOW.getTime();
      const startMs = endMs - spanHours * 60 * 60 * 1000;
      const points = [
        buildPoint(new Date(startMs).toISOString(), 310),
        buildPoint(new Date(endMs).toISOString(), 350),
      ];

      // Act
      const plot = buildPrefecturaPlot({
        points,
        levels: { alertCm: 650, evacuationCm: 700 },
        days: 30,
        now: REAL_NOW,
        width,
      });

      // Assert
      const labels = plot.xTicks.map((t) => t.label);
      expect(new Set(labels).size).toBe(labels.length);

      if (spanHours >= 96) {
        expect(plot.xTicks.length).toBeGreaterThanOrEqual(2);
        if (width >= 640) {
          expect(plot.xTicks).toHaveLength(5);
        }
        for (const label of labels) {
          expect(label).toMatch(/^\d{2}\/\d{2}$/);
        }
      } else {
        expect(labels[0]).toMatch(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
        expect(labels[labels.length - 1]).toMatch(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
        for (const middleLabel of labels.slice(1, -1)) {
          if (spanHours >= 48) {
            expect(middleLabel).toMatch(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
          } else {
            expect(middleLabel).toMatch(/^\d{2}:\d{2}$/);
          }
        }
      }

      for (let i = 1; i < plot.xTicks.length; i += 1) {
        const prev = plot.xTicks[i - 1];
        const curr = plot.xTicks[i];
        if (!prev || !curr) {
          throw new Error("Expected defined adjacent ticks");
        }
        expect(tickBounds(prev).right).toBeLessThan(tickBounds(curr).left);
      }
    },
  );
});

function tickBounds(tick: PrefecturaPlotTick): { left: number; right: number } {
  const width = tick.label.length * PREFECTURA_AXIS_FONT_SIZE * LEVEL_LABEL_CHAR_EM;
  if (tick.anchor === "start") {
    return { left: tick.x, right: tick.x + width };
  }
  if (tick.anchor === "end") {
    return { left: tick.x - width, right: tick.x };
  }
  return { left: tick.x - width / 2, right: tick.x + width / 2 };
}
