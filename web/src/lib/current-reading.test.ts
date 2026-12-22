import { describe, expect, test } from "vitest";

import { currentReading, pageInput, reading, requireCity } from "../test/builders";
import { PREFECTURA_SOURCE } from "./constants";
import {
  currentReadingOf,
  LOADING_CURRENT_READING,
  NO_CURRENT_READING,
  sameCurrentReading,
} from "./current-reading";
import {
  buildPrefecturaPageView,
  buildRiverPageView,
  lastKnownPageView,
  loadingPageView,
  unavailablePageView,
} from "./river-page-view";

const PASO = requireCity("paso-de-la-patria");
const NOW = new Date("2026-12-22T00:30:00.000Z");

describe("currentReadingOf", () => {
  test("takes the INA reading behind the main height, with its own stamp", () => {
    const view = buildRiverPageView(
      pageInput({
        reading: reading({
          height: "8,58",
          calendarDate: "2026-12-21",
          observedAtUtc: "2026-12-21T03:00:00.000Z",
        }),
        now: NOW,
      }),
    );

    expect(currentReadingOf(view)).toEqual({
      kind: "reading",
      source: "ina",
      reading: {
        centimeters: 858,
        calendarDate: "2026-12-21",
        observedAtUtc: "2026-12-21T03:00:00.000Z",
      },
    });
  });

  test("takes the Prefectura reading on its ART day when it is the main height", () => {
    const view = buildPrefecturaPageView({
      reading: {
        centimeters: 861,
        observedAt: new Date("2026-12-22T00:00:00.000Z"),
        source: PREFECTURA_SOURCE,
        trend: null,
      },
      city: PASO,
      now: NOW,
      inaTrendLine: null,
    });

    expect(currentReadingOf(view)).toEqual(
      currentReading({ source: "prefectura", centimeters: 861, calendarDate: "2026-12-21" }),
    );
  });

  test("a height remembered from an earlier visit is not a current reading", () => {
    const last = { centimeters: 700, calendarDate: "2026-12-10", levels: PASO.levels };

    expect(currentReadingOf(lastKnownPageView(last, PASO.slug, NOW))).toBe(NO_CURRENT_READING);
  });

  test("tells loading apart from having no reading", () => {
    expect(currentReadingOf(loadingPageView())).toBe(LOADING_CURRENT_READING);
    expect(currentReadingOf(unavailablePageView())).toBe(NO_CURRENT_READING);
    expect(currentReadingOf(buildRiverPageView(pageInput({ reading: null })))).toBe(
      NO_CURRENT_READING,
    );
  });
});

describe("sameCurrentReading", () => {
  test("compares source, height and stamp, not object identity", () => {
    expect(sameCurrentReading(currentReading(), currentReading())).toBe(true);
    expect(sameCurrentReading(currentReading(), currentReading({ centimeters: 862 }))).toBe(false);
    expect(sameCurrentReading(currentReading(), currentReading({ source: "ina" }))).toBe(false);
    expect(
      sameCurrentReading(
        currentReading(),
        currentReading({ observedAtUtc: "2026-12-22T00:15:00.000Z" }),
      ),
    ).toBe(false);
    expect(sameCurrentReading(LOADING_CURRENT_READING, NO_CURRENT_READING)).toBe(false);
    expect(sameCurrentReading(NO_CURRENT_READING, currentReading())).toBe(false);
  });
});
