import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import {
  buildNormalCandidates,
  chooseNormalCandidate,
  cloudFractionFromImageFile,
  cloudFractionFromPixels,
  medianByMonth,
  monthMedian,
  SATELLITE_WHITE_PIXEL_THRESHOLD,
  satelliteSummaryText,
} from "../../scripts/satellite-assets.mjs";

const WHITE_FIXTURE = fileURLToPath(
  new URL("../test/fixtures/satellite-white.jpg", import.meta.url),
);
const CLEAR_FIXTURE = fileURLToPath(
  new URL("../test/fixtures/satellite-clear.jpg", import.meta.url),
);

describe("the median helpers", () => {
  test("the month median keeps the middle value or averages the two in the center", () => {
    expect(monthMedian([3.4, 3.7, 3.9])).toBe(3.7);
    expect(monthMedian([3.4, 3.7, 3.9, 4.1])).toBe(3.8);
  });

  test("the median by month groups dates by calendar month", () => {
    const medians = medianByMonth([
      { date: "2024-01-01", heightCm: 320 },
      { date: "2025-01-01", heightCm: 360 },
      { date: "2024-02-01", heightCm: 400 },
      { date: "2025-02-01", heightCm: 500 },
    ]);

    expect(medians.get(1)).toBe(340);
    expect(medians.get(2)).toBe(450);
  });
});

describe("the normal selection helpers", () => {
  test("same-month candidates win over the neighbor month when they fit the median", () => {
    const candidates = buildNormalCandidates({
      heightsByDate: new Map([
        ["2025-11-28", 378],
        ["2025-10-19", 371],
      ]),
      month: 11,
      medianCm: 374,
    });

    expect(candidates.sameMonth.map((candidate) => candidate.date)).toEqual(["2025-11-28"]);
    expect(candidates.previousMonth.map((candidate) => candidate.date)).toEqual(["2025-10-19"]);
    expect(chooseNormalCandidate(candidates)?.date).toBe("2025-11-28");
  });

  test("the neighbor month is used when the target month has no candidate", () => {
    const candidates = buildNormalCandidates({
      heightsByDate: new Map([
        ["2025-10-19", 371],
        ["2025-09-03", 390],
      ]),
      month: 11,
      medianCm: 374,
    });

    expect(candidates.sameMonth).toEqual([]);
    expect(chooseNormalCandidate(candidates)?.date).toBe("2025-10-19");
  });
});

describe("the cloud detector", () => {
  test("a white pixel buffer is cloudy and a colored one is not", () => {
    expect(cloudFractionFromPixels(new Uint8Array([255, 255, 255, 255, 255, 255]))).toBe(1);
    expect(cloudFractionFromPixels(new Uint8Array([0, 128, 0, 0, 128, 0]))).toBe(0);
  });

  test("a white JPEG fixture is cloudy and a colored one is clear", async () => {
    const whiteFraction = await cloudFractionFromImageFile(WHITE_FIXTURE);
    const clearFraction = await cloudFractionFromImageFile(CLEAR_FIXTURE);

    expect(whiteFraction).toBeGreaterThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
    expect(clearFraction).toBeLessThan(SATELLITE_WHITE_PIXEL_THRESHOLD);
  });
});

describe("the formatted labels", () => {
  test("the summary adds the cloud suffix only when needed", () => {
    expect(satelliteSummaryText("03/11/2026", "7,27 m")).toBe("03/11/2026 · 7,27 m");
    expect(satelliteSummaryText("03/11/2026", "7,27 m", true)).toBe(
      "03/11/2026 · 7,27 m · con nubes",
    );
  });
});
