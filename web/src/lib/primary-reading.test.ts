import { describe, expect, test } from "vitest";

import { pageInput, reading, requireCity } from "../test/builders";
import { artCalendarDate } from "./art-time";
import {
  LAST_KNOWN_NOTICE_TEXT,
  MS_PER_HOUR,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  PRIMARY_SOURCE_TIE_HOURS,
  STATUS_ALERT_TEXT,
} from "./constants";
import type { PrefecturaReading } from "./prefectura";
import { resolvePrimaryRiverView, selectPrimarySource } from "./primary-reading";
import {
  buildRiverPageView,
  lastKnownPageView,
  loadingPageView,
  unavailablePageView,
} from "./river-page-view";
import { formatStaleWarning } from "./stale-warning";
import type { ReadingPageView, RiverPageView } from "./types";

const INA_INSTANT = new Date("2026-11-28T11:00:00.000Z"); // 08:00 ART
const PASO = requireCity("paso-de-la-patria");

function buildPrefecturaReading(overrides: Partial<PrefecturaReading> = {}): PrefecturaReading {
  return {
    centimeters: 655,
    observedAt: new Date("2026-11-28T15:00:00.000Z"), // 12:00 ART
    source: PREFECTURA_SOURCE,
    trend: { variationCm: 11, periodHours: 12 },
    ...overrides,
  };
}

function asReading(view: RiverPageView): ReadingPageView {
  expect(view.kind).toBe("reading");
  if (view.kind !== "reading") {
    throw new Error("expected a reading view");
  }
  return view;
}

describe("selectPrimarySource", () => {
  test("selects prefectura when it is newer by more than 3 hours", () => {
    // Arrange
    const prefecturaInstant = new Date(INA_INSTANT.getTime() + 4 * MS_PER_HOUR);

    // Act
    const selected = selectPrimarySource(INA_INSTANT, prefecturaInstant);

    // Assert
    expect(selected).toBe("prefectura");
  });

  test("selects prefectura when it is newer by exactly 3 hours", () => {
    // Arrange
    const prefecturaInstant = new Date(
      INA_INSTANT.getTime() + PRIMARY_SOURCE_TIE_HOURS * MS_PER_HOUR,
    );

    // Act
    const selected = selectPrimarySource(INA_INSTANT, prefecturaInstant);

    // Assert
    expect(selected).toBe("prefectura");
  });

  test("selects ina when prefectura is newer by 3 hours minus 1 millisecond", () => {
    // Arrange
    const prefecturaInstant = new Date(
      INA_INSTANT.getTime() + PRIMARY_SOURCE_TIE_HOURS * MS_PER_HOUR - 1,
    );

    // Act
    const selected = selectPrimarySource(INA_INSTANT, prefecturaInstant);

    // Assert
    expect(selected).toBe("ina");
  });

  test("selects ina when both readings have the same instant", () => {
    // Arrange
    const prefecturaInstant = new Date(INA_INSTANT.getTime());

    // Act
    const selected = selectPrimarySource(INA_INSTANT, prefecturaInstant);

    // Assert
    expect(selected).toBe("ina");
  });

  test("selects ina when ina is newer than prefectura", () => {
    // Arrange
    const prefecturaInstant = new Date(INA_INSTANT.getTime() - 2 * MS_PER_HOUR);

    // Act
    const selected = selectPrimarySource(INA_INSTANT, prefecturaInstant);

    // Assert
    expect(selected).toBe("ina");
  });

  test("selects prefectura when ina is null and prefectura is valid", () => {
    // Arrange & Act
    const selected = selectPrimarySource(null, INA_INSTANT);

    // Assert
    expect(selected).toBe("prefectura");
  });

  test("selects ina when prefectura is null and ina is valid", () => {
    // Arrange & Act
    const selected = selectPrimarySource(INA_INSTANT, null);

    // Assert
    expect(selected).toBe("ina");
  });

  test("returns null when both instants are null", () => {
    // Arrange & Act
    const selected = selectPrimarySource(null, null);

    // Assert
    expect(selected).toBeNull();
  });
});

describe("resolvePrimaryRiverView", () => {
  test("stays loading when inaView is loading even if prefectura is valid", () => {
    // Arrange
    const inaView = loadingPageView();
    const prefectura = buildPrefecturaReading();

    // Act
    const resolved = resolvePrimaryRiverView({
      inaView,
      prefectura,
      city: PASO,
      now: new Date("2026-11-28T16:00:00.000Z"),
    });

    // Assert
    expect(resolved).toEqual(inaView);
  });

  test("keeps empty and unavailable views when prefectura is null", () => {
    // Arrange
    const emptyView = buildRiverPageView(pageInput({ reading: null }));
    const unavailableView = unavailablePageView();
    const now = new Date("2026-11-28T16:00:00.000Z");

    // Act
    const resolvedEmpty = resolvePrimaryRiverView({
      inaView: emptyView,
      prefectura: null,
      city: PASO,
      now,
    });
    const resolvedUnavailable = resolvePrimaryRiverView({
      inaView: unavailableView,
      prefectura: null,
      city: PASO,
      now,
    });

    // Assert
    expect(resolvedEmpty).toEqual(emptyView);
    expect(resolvedUnavailable).toEqual(unavailableView);
  });

  test("returns prefectura reading view when ina is empty and prefectura is valid", () => {
    // Arrange
    const emptyView = buildRiverPageView(pageInput({ reading: null }));
    const prefectura = buildPrefecturaReading();

    // Act
    const resolved = asReading(
      resolvePrimaryRiverView({
        inaView: emptyView,
        prefectura,
        city: PASO,
        now: new Date("2026-11-28T16:00:00.000Z"),
      }),
    );

    // Assert
    expect(resolved).toMatchObject({
      primarySource: "prefectura",
      heightLabel: "6,55\u00A0m",
      sourceLine: "Prefectura Naval · 28/11 12:00 (ART)",
      morningReadingLine: null,
      trendLine: null,
      prefecturaTrendLine: "Crece 0,11\u00A0m en 12\u00A0h",
      notice: null,
    });
  });

  test("returns prefectura reading view with null notice when ina is unavailable with no last-known", () => {
    // Arrange
    const unavailableView = unavailablePageView();
    const prefectura = buildPrefecturaReading();

    // Act
    const resolved = asReading(
      resolvePrimaryRiverView({
        inaView: unavailableView,
        prefectura,
        city: PASO,
        now: new Date("2026-11-28T16:00:00.000Z"),
      }),
    );

    // Assert
    expect(resolved).toMatchObject({
      primarySource: "prefectura",
      heightLabel: "6,55\u00A0m",
      notice: null,
      trendLine: null,
    });
  });

  test("prefectura wins over ina lastKnown when >= 3 hours newer and clears lastKnown notice", () => {
    // Arrange
    const inaLastKnown = lastKnownPageView(
      {
        centimeters: 645,
        calendarDate: "2026-11-28",
        observedAtUtc: "2026-11-28T11:00:00.000Z", // 08:00 ART
        levels: PASO.levels,
      },
      PASO.slug,
      new Date("2026-11-28T16:00:00.000Z"),
    );
    const prefectura = buildPrefecturaReading({
      observedAt: new Date("2026-11-28T15:00:00.000Z"), // 12:00 ART (+4 h)
    });

    // Act
    const resolved = asReading(
      resolvePrimaryRiverView({
        inaView: inaLastKnown,
        prefectura,
        city: PASO,
        now: new Date("2026-11-28T16:00:00.000Z"),
      }),
    );

    // Assert
    expect(resolved).toMatchObject({
      primarySource: "prefectura",
      heightLabel: "6,55\u00A0m",
      notice: null,
      staleWarning: null,
    });
  });

  test("ina lastKnown wins over prefectura when prefectura is < 3 hours newer and keeps notice", () => {
    // Arrange
    const inaLastKnown = lastKnownPageView(
      {
        centimeters: 645,
        calendarDate: "2026-11-28",
        observedAtUtc: "2026-11-28T11:00:00.000Z", // 08:00 ART
        levels: PASO.levels,
      },
      PASO.slug,
      new Date("2026-11-28T14:00:00.000Z"),
    );
    const prefectura = buildPrefecturaReading({
      observedAt: new Date("2026-11-28T13:00:00.000Z"), // 10:00 ART (+2 h)
    });

    // Act
    const resolved = asReading(
      resolvePrimaryRiverView({
        inaView: inaLastKnown,
        prefectura,
        city: PASO,
        now: new Date("2026-11-28T14:00:00.000Z"),
      }),
    );

    // Assert
    expect(resolved).toMatchObject({
      primarySource: "ina",
      heightLabel: "6,45\u00A0m",
      notice: LAST_KNOWN_NOTICE_TEXT,
    });
  });

  test("prefectura primary preserves ina trendLine, clears morningReadingLine, and computes status and heightBand from prefectura", () => {
    // Arrange
    const corrientes = requireCity("corrientes");
    const inaView = buildRiverPageView(
      pageInput({
        reading: reading({
          height: "6,45",
          calendarDate: "2026-11-28",
          observedAtUtc: "2026-11-28T11:00:00.000Z", // 08:00 ART
        }),
        trendBase: reading({ height: "6,35", calendarDate: "2026-11-27" }),
        levels: corrientes.levels,
        stationSlug: "corrientes",
        now: new Date("2026-11-28T16:00:00.000Z"),
      }),
    );
    const prefectura = buildPrefecturaReading({
      centimeters: 655,
      observedAt: new Date("2026-11-28T15:00:00.000Z"), // 12:00 ART
      trend: { variationCm: 11, periodHours: 12 },
    });

    // Act
    const resolved = asReading(
      resolvePrimaryRiverView({
        inaView,
        prefectura,
        city: corrientes,
        now: new Date("2026-11-28T16:00:00.000Z"),
      }),
    );

    // Assert
    expect(resolved.heightLabel).toBe("6,55\u00A0m");
    expect(resolved.status?.label).toBe(STATUS_ALERT_TEXT);
    expect(resolved.heightBand?.label).toBe("Alerta");
    expect(resolved.morningReadingLine).toBeNull();
    expect(resolved.trendLine).toBe("Subió 10\u00A0cm desde el 27/11");
    expect(resolved).toMatchObject({
      primarySource: "prefectura",
      sourceLine: "Prefectura Naval · 28/11 12:00 (ART)",
      prefecturaTrendLine: "Crece 0,11\u00A0m en 12\u00A0h",
      staleWarning: null,
    });
  });

  test("sets staleWarning verbatim and stale heightBand when prefectura primary is older than 34 hours, and null at <= 34 hours", () => {
    // Arrange
    const corrientes = requireCity("corrientes");
    const prefectura = buildPrefecturaReading({
      centimeters: 655,
      observedAt: new Date("2026-11-28T15:00:00.000Z"),
    });
    const staleNow = new Date(
      prefectura.observedAt.getTime() + PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR + 1,
    );
    const freshNow = new Date(
      prefectura.observedAt.getTime() + PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR,
    );
    const emptyView = buildRiverPageView(pageInput({ reading: null }));

    // Act
    const staleResolved = asReading(
      resolvePrimaryRiverView({
        inaView: emptyView,
        prefectura,
        city: corrientes,
        now: staleNow,
      }),
    );
    const freshResolved = asReading(
      resolvePrimaryRiverView({
        inaView: emptyView,
        prefectura,
        city: corrientes,
        now: freshNow,
      }),
    );

    // Assert
    expect(staleResolved.staleWarning).toBe(
      formatStaleWarning(artCalendarDate(prefectura.observedAt)),
    );
    expect(staleResolved.heightBand?.detailLine).toBe("Medido el 28/11");
    expect(freshResolved.staleWarning).toBeNull();
    expect(freshResolved.heightBand?.detailLine).toBe(
      "Río en nivel de alerta. Atención en la costa baja.",
    );
  });
});
