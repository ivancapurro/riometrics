import { describe, expect, test } from "vitest";

import { formatDailyTrend } from "./trend";

describe("formatDailyTrend", () => {
  test("sube names the centimeters and the previous date", () => {
    expect(
      formatDailyTrend({
        latestCm: 777,
        latestDate: "2026-10-22",
        previousCm: 765,
        previousDate: "2026-10-21",
      }),
    ).toBe("sube 12 cm desde el 21/10");
  });

  test("baja names the centimeters and the previous date", () => {
    expect(
      formatDailyTrend({
        latestCm: 777,
        latestDate: "2026-10-22",
        previousCm: 782,
        previousDate: "2026-10-21",
      }),
    ).toBe("baja 5 cm desde el 21/10");
  });

  test("igual does not invent a centimeter delta", () => {
    expect(
      formatDailyTrend({
        latestCm: 700,
        latestDate: "2026-10-22",
        previousCm: 700,
        previousDate: "2026-10-21",
      }),
    ).toBe("igual desde el 21/10");
  });
});
