import { describe, expect, test } from "vitest";

import { rawObservation, rawSeries } from "../test/builders";
import { InaPayloadError } from "./errors";
import { parseSeries18Text } from "./parse-series18";
import { quoteValorNumbers } from "./quote-valor";
import { compareWithPreviousDay } from "./trend";
import { toUtcIso } from "./utc-instant";

const NOW = new Date("2026-10-22T18:00:00.000Z");

describe("toUtcIso", () => {
  test("keeps a Z timestamp and an ART offset as UTC", () => {
    expect(toUtcIso("2026-10-22T03:00:00.000Z")).toBe("2026-10-22T03:00:00.000Z");
    expect(toUtcIso("2026-10-22T00:00:00.000-03:00")).toBe("2026-10-22T03:00:00.000Z");
  });

  test("rejects a timestamp without a zone and an impossible day", () => {
    expect(toUtcIso("2026-10-22T03:00:00")).toBeNull();
    expect(toUtcIso("2026-10-22")).toBeNull();
    expect(toUtcIso("2026-02-31T00:00:00.000Z")).toBeNull();
  });
});

describe("quoteValorNumbers", () => {
  test("preserves trailing zeros that JSON.parse would drop", () => {
    expect(quoteValorNumbers('{"valor":4.10}')).toBe('{"valor":"4.10"}');
    expect(quoteValorNumbers('{"valor": 7.77}')).toBe('{"valor":"7.77"}');
  });
});

describe("parseSeries18Text", () => {
  test("7,00 m is 700 cm and JSON numbers avoid the float trap", () => {
    const comma = parseSeries18Text(rawSeries([rawObservation({ valorText: '"7,00"' })]), NOW);
    const trapped = parseSeries18Text(
      rawSeries([
        rawObservation({ timestart: "2026-10-21T03:00:00.000Z", valorText: "4.10" }),
        rawObservation({ valorText: "1.15" }),
      ]),
      NOW,
    );

    expect(comma[0]?.centimeters).toBe(700);
    expect(trapped.map((reading) => reading.centimeters)).toEqual([410, 115]);
    expect(4.1 * 100).toBeLessThan(410);
    expect(1.15 * 100).toBeLessThan(115);
  });

  test("keeps inclusive bounds and discards levels outside -2..15 m", () => {
    const readings = parseSeries18Text(
      rawSeries([
        rawObservation({ timestart: "2026-10-19T03:00:00.000Z", valorText: "-2" }),
        rawObservation({ timestart: "2026-10-20T03:00:00.000Z", valorText: "15.00" }),
        rawObservation({ timestart: "2026-10-21T03:00:00.000Z", valorText: "-2.01" }),
        rawObservation({ timestart: "2026-10-22T03:00:00.000Z", valorText: "15.01" }),
      ]),
      NOW,
    );

    expect(readings.map((reading) => reading.centimeters)).toEqual([-200, 1500]);
  });

  test("discards exponents, wrong series, missing zones, and future rows", () => {
    const readings = parseSeries18Text(
      rawSeries([
        rawObservation({ valorText: "1e1" }),
        rawObservation({
          timestart: "2026-10-21T03:00:00.000Z",
          valorText: "7.00",
          seriesId: 19,
        }),
        rawObservation({ timestart: "2026-10-21T03:00:00", valorText: "7.00" }),
        rawObservation({ timestart: "2026-10-23T03:00:00.000Z", valorText: "7.00" }),
        rawObservation({ timestart: "2026-10-22T00:00:00.000-03:00", valorText: "7.77" }),
      ]),
      NOW,
    );

    expect(readings).toHaveLength(1);
    expect(readings[0]?.centimeters).toBe(777);
    expect(readings[0]?.observedAtUtc).toBe("2026-10-22T03:00:00.000Z");
    expect(readings[0]?.calendarDate).toBe("2026-10-22");
  });

  test("does not keep HTML fields from INA", () => {
    const script = "<script>alert(1)</script>";
    const readings = parseSeries18Text(
      rawSeries([rawObservation({ valorText: "7.77", nombre: script })]),
      NOW,
    );

    expect(JSON.stringify(readings)).not.toContain("script");
    expect(readings[0]?.centimeters).toBe(777);
  });

  test("uses the later row when one day has two readings", () => {
    const readings = parseSeries18Text(
      rawSeries([
        rawObservation({ timestart: "2026-10-21T03:00:00.000Z", valorText: "7.00" }),
        rawObservation({ timestart: "2026-10-22T03:00:00.000Z", valorText: "7.10" }),
        rawObservation({ timestart: "2026-10-22T15:00:00.000Z", valorText: "7.40" }),
      ]),
      NOW,
    );
    const comparison = compareWithPreviousDay(readings);

    expect(comparison.latest?.centimeters).toBe(740);
    expect(comparison.latest?.calendarDate).toBe("2026-10-22");
    expect(comparison.previousDay?.centimeters).toBe(700);
  });

  test("uses the last earlier reading within 7 days when yesterday is missing", () => {
    const readings = parseSeries18Text(
      rawSeries([
        rawObservation({ timestart: "2026-10-20T03:00:00.000Z", valorText: "7.50" }),
        rawObservation({ timestart: "2026-10-22T03:00:00.000Z", valorText: "7.77" }),
      ]),
      NOW,
    );
    const comparison = compareWithPreviousDay(readings);

    expect(comparison.latest?.centimeters).toBe(777);
    expect(comparison.previousDay?.calendarDate).toBe("2026-10-20");
    expect(comparison.previousDay?.centimeters).toBe(750);
  });

  test("an empty array has no readings", () => {
    expect(parseSeries18Text("[]", NOW)).toEqual([]);
  });

  test("an array whose rows are all invalid has no readings", () => {
    const invalid = rawSeries([rawObservation({ valorText: "1e1" })]);
    expect(parseSeries18Text(invalid, NOW)).toEqual([]);
  });

  test("a payload that is not an array is rejected", () => {
    expect(() => parseSeries18Text('{"valor":7.77}', NOW)).toThrow(InaPayloadError);
    expect(() => parseSeries18Text("not-json", NOW)).toThrow(InaPayloadError);
  });
});
