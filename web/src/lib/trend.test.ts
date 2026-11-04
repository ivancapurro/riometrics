import { describe, expect, test } from "vitest";

import { formatTrend } from "./trend";

describe("formatTrend", () => {
  test("Subió names the centimeters and the previous date", () => {
    expect(
      formatTrend({
        latestCm: 777,
        latestDate: "2026-10-22",
        previousCm: 765,
        previousDate: "2026-10-21",
      }),
    ).toBe("Subió 12 cm desde el 21/10");
  });

  test("Bajó names the centimeters and the previous date", () => {
    expect(
      formatTrend({
        latestCm: 777,
        latestDate: "2026-10-22",
        previousCm: 782,
        previousDate: "2026-10-21",
      }),
    ).toBe("Bajó 5 cm desde el 21/10");
  });

  test("igual does not invent a centimeter delta", () => {
    expect(
      formatTrend({
        latestCm: 700,
        latestDate: "2026-10-22",
        previousCm: 700,
        previousDate: "2026-10-21",
      }),
    ).toBe("Igual desde el 21/10");
  });
});
