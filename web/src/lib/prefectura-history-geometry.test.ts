import { describe, expect, test } from "vitest";
import type { PrefecturaHistoryPoint } from "./prefectura-history";
import { buildPrefecturaPlot } from "./prefectura-history-geometry";

const NOW = new Date("2026-11-11T15:00:00.000Z");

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
    expect(wide.xTicks.slice(0, -1).every((tick) => tick.anchor === "middle")).toBe(true);
    expect(wide.xTicks[wide.xTicks.length - 1]?.anchor).toBe("end");
  });
});
