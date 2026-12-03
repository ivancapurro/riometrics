import { describe, expect, test } from "vitest";

import {
  MS_PER_HOUR,
  PREFECTURA_API_ORIGIN,
  PREFECTURA_API_PATH,
  PREFECTURA_SOURCE,
  PREFECTURA_STALE_AFTER_HOURS,
  PREFECTURA_STATION_IDS,
} from "./constants";
import { PrefecturaError } from "./errors";
import {
  formatPrefecturaLine,
  formatPrefecturaSourceLine,
  formatPrefecturaTrend,
  isPrefecturaAllowlistedCity,
  isPrefecturaStale,
  parsePrefecturaStationsPayload,
  prefecturaApiUrl,
} from "./prefectura";

type PrefecturaStationsPayload = {
  stations: unknown;
  source: unknown;
};

const PASO_SLUG = "paso-de-la-patria";

function pasoPayload(
  entry: Record<string, unknown> = {},
  source: unknown = PREFECTURA_SOURCE,
): PrefecturaStationsPayload {
  return {
    stations: {
      [PASO_SLUG]: {
        height_m: 6.98,
        observed_at_art: "2026-11-11T18:00:00-03:00",
        prefectura_id: PREFECTURA_STATION_IDS[PASO_SLUG],
        ...entry,
      },
    },
    source,
  };
}

function requirePasoReading(entry: Record<string, unknown> = {}) {
  const reading = parsePrefecturaStationsPayload(pasoPayload(entry), PASO_SLUG);
  if (reading === null) {
    throw new Error("Paso de la Patria reading missing");
  }
  return reading;
}

function buildValidStationsPayload(
  overrides: Partial<PrefecturaStationsPayload> = {},
): PrefecturaStationsPayload {
  return {
    stations: {
      "paso-de-la-patria": {
        height_m: 6.98,
        observed_at_art: "2026-11-11T18:00:00-03:00",
        prefectura_id: "120",
      },
      corrientes: {
        height_m: 6.82,
        observed_at_art: "2026-11-11T18:00:00-03:00",
        prefectura_id: "130",
      },
      gualeguaychu: {
        height_m: 1.92,
        observed_at_art: "2026-11-11T00:00:00-03:00",
        prefectura_id: "740",
      },
    },
    source: PREFECTURA_SOURCE,
    ...overrides,
  };
}

describe("prefecturaApiUrl", () => {
  test("builds the default endpoint from PREFECTURA_API_ORIGIN and PREFECTURA_API_PATH", () => {
    // Arrange & Act
    const url = prefecturaApiUrl();

    // Assert
    expect(url).toBe("https://riometrics-server.vercel.app/api/prefectura/stations");
    expect(url).toBe(`${PREFECTURA_API_ORIGIN}${PREFECTURA_API_PATH}`);
  });

  test("respects an overridden origin", () => {
    // Arrange & Act
    const url = prefecturaApiUrl("http://localhost:3000");

    // Assert
    expect(url).toBe("http://localhost:3000/api/prefectura/stations");
  });
});

describe("isPrefecturaAllowlistedCity", () => {
  test("returns true for all 13 allowlisted cities", () => {
    // Arrange
    const slugs = Object.keys(PREFECTURA_STATION_IDS);
    expect(slugs).toHaveLength(13);

    // Act & Assert
    for (const slug of slugs) {
      expect(isPrefecturaAllowlistedCity(slug)).toBe(true);
    }
  });

  test("returns false for unknown or non-allowlisted cities", () => {
    // Arrange
    const unknownSlugs = ["ciudad-sin-prefectura", "buenos-aires", "itati", ""];

    // Act & Assert
    for (const slug of unknownSlugs) {
      expect(isPrefecturaAllowlistedCity(slug)).toBe(false);
    }
  });
});

describe("parsePrefecturaStationsPayload", () => {
  test("returns parsed reading for an allowlisted city", () => {
    // Arrange
    const payload = buildValidStationsPayload();

    // Act
    const reading = parsePrefecturaStationsPayload(payload, "corrientes");

    // Assert
    expect(reading).toEqual({
      centimeters: 682,
      observedAt: new Date("2026-11-11T21:00:00.000Z"),
      source: PREFECTURA_SOURCE,
      trend: null,
    });
  });

  test("returns parsed reading for gualeguaychu with 740", () => {
    // Arrange
    const payload = buildValidStationsPayload();

    // Act
    const reading = parsePrefecturaStationsPayload(payload, "gualeguaychu");

    // Assert
    expect(reading).toEqual({
      centimeters: 192,
      observedAt: new Date("2026-11-11T03:00:00.000Z"),
      source: PREFECTURA_SOURCE,
      trend: null,
    });
  });

  test("returns null when allowlisted city is missing from stations object", () => {
    // Arrange
    const payload = buildValidStationsPayload({
      stations: {
        "paso-de-la-patria": {
          height_m: 6.98,
          observed_at_art: "2026-11-11T18:00:00-03:00",
          prefectura_id: "120",
        },
      },
    });

    // Act
    const reading = parsePrefecturaStationsPayload(payload, "corrientes");

    // Assert
    expect(reading).toBeNull();
  });

  test("returns null when city is not allowlisted", () => {
    // Arrange
    const payload = buildValidStationsPayload();

    // Act
    const reading = parsePrefecturaStationsPayload(payload, "ciudad-sin-prefectura");

    // Assert
    expect(reading).toBeNull();
  });

  test("rejects non-object payload or wrong source", () => {
    // Arrange, Act & Assert
    expect(() => parsePrefecturaStationsPayload(null, "corrientes")).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload("raw string", "corrientes")).toThrow(
      PrefecturaError,
    );
    expect(() =>
      parsePrefecturaStationsPayload(buildValidStationsPayload({ source: "INA" }), "corrientes"),
    ).toThrow(PrefecturaError);
    expect(() =>
      parsePrefecturaStationsPayload(
        buildValidStationsPayload({ stations: "not-an-object" }),
        "corrientes",
      ),
    ).toThrow(PrefecturaError);
  });

  test("rejects station entry with station id mismatch", () => {
    // Arrange
    const payload = buildValidStationsPayload({
      stations: {
        gualeguaychu: {
          height_m: 1.82,
          observed_at_art: "2026-11-11T00:00:00-03:00",
          prefectura_id: "750", // Mismatched (Boca Gualeguaychu instead of 740)
        },
      },
    });

    // Act & Assert
    expect(() => parsePrefecturaStationsPayload(payload, "gualeguaychu")).toThrow(PrefecturaError);
  });

  test("rejects station entry with invalid height or date", () => {
    // Arrange
    const invalidHeightPayload = buildValidStationsPayload({
      stations: {
        corrientes: {
          height_m: "not-a-number",
          observed_at_art: "2026-11-11T18:00:00-03:00",
          prefectura_id: "130",
        },
      },
    });
    const invalidDatePayload = buildValidStationsPayload({
      stations: {
        corrientes: {
          height_m: 6.82,
          observed_at_art: "2026-11-11T18:00:00Z", // Missing -03:00
          prefectura_id: "130",
        },
      },
    });

    // Act & Assert
    expect(() => parsePrefecturaStationsPayload(invalidHeightPayload, "corrientes")).toThrow(
      PrefecturaError,
    );
    expect(() => parsePrefecturaStationsPayload(invalidDatePayload, "corrientes")).toThrow(
      PrefecturaError,
    );
  });

  test("accepts heights at the negative and positive boundaries", () => {
    // Arrange
    const slightlyNegative = requirePasoReading({ height_m: -0.2 });
    const atMinimum = requirePasoReading({ height_m: -2 });
    const atMaximum = requirePasoReading({ height_m: 15 });

    // Act & Assert
    expect(slightlyNegative.centimeters).toBe(-20);
    expect(atMinimum.centimeters).toBe(-200);
    expect(atMaximum.centimeters).toBe(1500);
  });

  test("rejects arrays, undefined, and non-finite heights on the live stations path", () => {
    // Arrange
    const arrayPayload = [pasoPayload()];
    const nanPayload = pasoPayload({ height_m: Number.NaN });
    const infinitePayload = pasoPayload({ height_m: Number.POSITIVE_INFINITY });

    // Act & Assert
    expect(() => parsePrefecturaStationsPayload(undefined, PASO_SLUG)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload(arrayPayload, PASO_SLUG)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload(nanPayload, PASO_SLUG)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload(infinitePayload, PASO_SLUG)).toThrow(
      PrefecturaError,
    );
  });

  test("rejects heights outside [-2, 15] or with more than 2 decimals", () => {
    // Arrange
    const belowRange = pasoPayload({ height_m: -2.01 });
    const aboveRange = pasoPayload({ height_m: 15.01 });
    const extraDecimals = pasoPayload({ height_m: 6.981 });
    const thousandth = pasoPayload({ height_m: 0.001 });

    // Act & Assert
    expect(() => parsePrefecturaStationsPayload(belowRange, PASO_SLUG)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload(aboveRange, PASO_SLUG)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload(extraDecimals, PASO_SLUG)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload(thousandth, PASO_SLUG)).toThrow(PrefecturaError);
  });

  test("rejects observed_at_art without -03:00 or an impossible calendar date", () => {
    // Arrange
    const invalidTimes = [
      "2026-11-11T18:00:00Z",
      "2026-11-11T18:00:00-04:00",
      "2026-02-30T10:00:00-03:00",
      12345,
    ];

    // Act & Assert
    for (const observed_at_art of invalidTimes) {
      expect(() =>
        parsePrefecturaStationsPayload(pasoPayload({ observed_at_art }), PASO_SLUG),
      ).toThrow(PrefecturaError);
    }
  });

  test("rejects a source that is empty or contains markup", () => {
    // Arrange
    const emptySource = pasoPayload({}, "");
    const markupSource = pasoPayload({}, "Prefectura Naval Argentina<script>alert(1)</script>");

    // Act & Assert
    expect(() => parsePrefecturaStationsPayload(emptySource, PASO_SLUG)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaStationsPayload(markupSource, PASO_SLUG)).toThrow(PrefecturaError);
  });

  test("parses old server payloads missing variation_m and period_h with trend null", () => {
    // Arrange & Act
    const reading = requirePasoReading();

    // Assert
    expect(reading).toMatchObject({
      centimeters: 698,
      trend: null,
    });
  });

  test("returns trend null when variation_m or period_h is null or only one is present", () => {
    // Arrange
    const cases: Record<string, unknown>[] = [
      { variation_m: null, period_h: null },
      { variation_m: 0.11, period_h: null },
      { variation_m: null, period_h: 12 },
      { variation_m: 0.11 },
      { period_h: 12 },
    ];

    for (const entry of cases) {
      // Act
      const reading = requirePasoReading(entry);

      // Assert
      expect(reading).toMatchObject({ centimeters: 698, trend: null });
    }
  });

  test("parses positive, negative, and zero variation_m with valid period_h into trend", () => {
    // Arrange & Act
    const rising = requirePasoReading({ variation_m: 0.11, period_h: 12 });
    const falling = requirePasoReading({ variation_m: -0.05, period_h: 2 });
    const steady = requirePasoReading({ variation_m: 0, period_h: 2 });

    // Assert
    expect(rising).toMatchObject({ trend: { variationCm: 11, periodHours: 12 } });
    expect(falling).toMatchObject({ trend: { variationCm: -5, periodHours: 2 } });
    expect(steady).toMatchObject({ trend: { variationCm: 0, periodHours: 2 } });
  });

  test("returns trend null without throwing when variation_m or period_h is invalid", () => {
    // Arrange
    const invalidEntries: Record<string, unknown>[] = [
      { variation_m: "0.11", period_h: 12 },
      { variation_m: Number.NaN, period_h: 12 },
      { variation_m: Number.POSITIVE_INFINITY, period_h: 12 },
      { variation_m: 0.123, period_h: 12 },
      { variation_m: 17.01, period_h: 12 },
      { variation_m: -17.01, period_h: 12 },
      { variation_m: 0.11, period_h: 0 },
      { variation_m: 0.11, period_h: -2 },
      { variation_m: 0.11, period_h: 2.5 },
      { variation_m: 0.11, period_h: 169 },
      { variation_m: 0.11, period_h: "12" },
    ];

    for (const entry of invalidEntries) {
      // Act
      const reading = requirePasoReading(entry);

      // Assert
      expect(reading).toMatchObject({
        centimeters: 698,
        observedAt: new Date("2026-11-11T21:00:00.000Z"),
        trend: null,
      });
    }
  });
});

describe("formatPrefecturaTrend & formatPrefecturaSourceLine", () => {
  test("formats rising, falling, level, and null Prefectura trends with comma decimals and no arrows", () => {
    // Arrange & Act
    const rising = formatPrefecturaTrend({ variationCm: 11, periodHours: 12 });
    const falling = formatPrefecturaTrend({ variationCm: -5, periodHours: 2 });
    const steady = formatPrefecturaTrend({ variationCm: 0, periodHours: 2 });
    const missing = formatPrefecturaTrend(null);

    // Assert
    expect(rising).toBe("Crece 0,11\u00A0m en 12\u00A0h");
    expect(falling).toBe("Baja 0,05\u00A0m en 2\u00A0h");
    expect(steady).toBe("Sin cambios en 2\u00A0h");
    expect(missing).toBeNull();
    for (const text of [rising, falling, steady]) {
      expect(text).not.toMatch(/^(CRECE|BAJA)$/);
      expect(text).not.toMatch(/[↑↓↗↘▲▼]/);
    }
  });

  test("formats Prefectura primary source line in ART", () => {
    // Arrange
    const reading = requirePasoReading({ observed_at_art: "2026-11-28T12:00:00-03:00" });

    // Act
    const line = formatPrefecturaSourceLine(reading);

    // Assert
    expect(line).toBe("Prefectura Naval · 28/11 12:00 (ART)");
  });
});

describe("isPrefecturaStale & formatPrefecturaLine", () => {
  test("formats fresh reading up to exactly 34 hours", () => {
    // Arrange
    const reading = requirePasoReading();
    const observedMs = reading.observedAt.getTime();
    const exact34hNow = new Date(observedMs + PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR);

    // Act
    const isStale = isPrefecturaStale(reading.observedAt, exact34hNow);
    const line = formatPrefecturaLine(reading, exact34hNow);

    // Assert
    expect(isStale).toBe(false);
    expect(line).toBe(
      "Prefectura: 6,98\u00A0m · 11/11 18:00 (ART) · Fuente: Prefectura Naval Argentina",
    );
  });

  test("formats fresh reading at 34 hours minus 1 millisecond", () => {
    // Arrange
    const readingJustBelow = requirePasoReading();
    const justBelow34hNow = new Date(
      readingJustBelow.observedAt.getTime() + PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR - 1,
    );

    // Act
    const isStaleJustBelow = isPrefecturaStale(readingJustBelow.observedAt, justBelow34hNow);
    const lineJustBelow = formatPrefecturaLine(readingJustBelow, justBelow34hNow);

    // Assert
    expect(isStaleJustBelow).toBe(false);
    expect(lineJustBelow).toBe(
      "Prefectura: 6,98\u00A0m · 11/11 18:00 (ART) · Fuente: Prefectura Naval Argentina",
    );
  });

  test("formats stale reading at 34 hours plus 1 millisecond as dato viejo (DD/MM)", () => {
    // Arrange
    const reading = requirePasoReading();
    const observedMs = reading.observedAt.getTime();
    const staleNow = new Date(observedMs + PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR + 1);

    // Act
    const isStale = isPrefecturaStale(reading.observedAt, staleNow);
    const line = formatPrefecturaLine(reading, staleNow);

    // Assert
    expect(isStale).toBe(true);
    expect(line).toBe("Prefectura: dato viejo (11/11)");
  });

  test("formats old reading on previous days as dato viejo (DD/MM)", () => {
    // Arrange
    const reading = requirePasoReading({ observed_at_art: "2026-11-10T09:00:00-03:00" });
    const now = new Date("2026-11-12T12:00:00-03:00");

    // Act
    const line = formatPrefecturaLine(reading, now);

    // Assert
    expect(line).toBe("Prefectura: dato viejo (10/11)");
  });
});
