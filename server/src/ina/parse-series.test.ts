import { describe, expect, test } from "vitest";
import { parseSeriesText } from "./parse-series.js";

const NOW = new Date("2026-10-28T17:00:00.000Z");

describe("parseSeriesText", () => {
  test("keeps 6,50 m as 650 cm on the ART date of the INA stamp", () => {
    const body = '[{"series_id":18,"timestart":"2026-10-28T03:00:00.000Z","valor":6.50}]';

    const readings = parseSeriesText(body, 18, NOW);

    expect(readings).toEqual([
      {
        centimeters: 650,
        observedAtUtc: "2026-10-28T03:00:00.000Z",
        calendarDate: "2026-10-28",
      },
    ]);
  });
});
