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
  isPrefecturaAllowlistedCity,
  isPrefecturaStale,
  parsePrefecturaReading,
  parsePrefecturaStationsPayload,
  prefecturaApiUrl,
} from "./prefectura";

type PrefecturaPayload = {
  height_m: unknown;
  observed_at_art: unknown;
  source: unknown;
};

type PrefecturaStationsPayload = {
  stations: unknown;
  source: unknown;
};

function buildValidPayload(overrides: Partial<PrefecturaPayload> = {}): PrefecturaPayload {
  return {
    height_m: 6.98,
    observed_at_art: "2026-11-11T18:00:00-03:00",
    source: PREFECTURA_SOURCE,
    ...overrides,
  };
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
});

describe("parsePrefecturaReading", () => {
  test("accepts a valid payload and returns centimeters, date, and source", () => {
    // Arrange
    const payload = buildValidPayload();

    // Act
    const reading = parsePrefecturaReading(payload);

    // Assert
    expect(reading.centimeters).toBe(698);
    expect(reading.observedAt.toISOString()).toBe("2026-11-11T21:00:00.000Z");
    expect(reading.source).toBe("Prefectura Naval Argentina");
  });

  test("accepts negative height within boundary and zero", () => {
    // Arrange
    const payloadMinusZeroTwenty = buildValidPayload({ height_m: -0.2 });
    const payloadBoundaryMin = buildValidPayload({ height_m: -2 });
    const payloadBoundaryMax = buildValidPayload({ height_m: 15 });

    // Act & Assert
    expect(parsePrefecturaReading(payloadMinusZeroTwenty).centimeters).toBe(-20);
    expect(parsePrefecturaReading(payloadBoundaryMin).centimeters).toBe(-200);
    expect(parsePrefecturaReading(payloadBoundaryMax).centimeters).toBe(1500);
  });

  test("rejects null, non-objects, and arrays", () => {
    // Arrange, Act & Assert
    expect(() => parsePrefecturaReading(null)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaReading(undefined)).toThrow(PrefecturaError);
    expect(() => parsePrefecturaReading("raw string")).toThrow(PrefecturaError);
    expect(() => parsePrefecturaReading([buildValidPayload()])).toThrow(PrefecturaError);
  });

  test("rejects string, NaN, and non-finite heights", () => {
    // Arrange, Act & Assert
    expect(() => parsePrefecturaReading(buildValidPayload({ height_m: "6.98" }))).toThrow(
      PrefecturaError,
    );
    expect(() => parsePrefecturaReading(buildValidPayload({ height_m: Number.NaN }))).toThrow(
      PrefecturaError,
    );
    expect(() =>
      parsePrefecturaReading(buildValidPayload({ height_m: Number.POSITIVE_INFINITY })),
    ).toThrow(PrefecturaError);
  });

  test("rejects heights out of [-2, 15] range", () => {
    // Arrange, Act & Assert
    expect(() => parsePrefecturaReading(buildValidPayload({ height_m: -2.01 }))).toThrow(
      PrefecturaError,
    );
    expect(() => parsePrefecturaReading(buildValidPayload({ height_m: 15.01 }))).toThrow(
      PrefecturaError,
    );
  });

  test("rejects heights with more than 2 decimal places", () => {
    // Arrange, Act & Assert
    expect(() => parsePrefecturaReading(buildValidPayload({ height_m: 6.981 }))).toThrow(
      PrefecturaError,
    );
    expect(() => parsePrefecturaReading(buildValidPayload({ height_m: 6.985 }))).toThrow(
      PrefecturaError,
    );
    expect(() => parsePrefecturaReading(buildValidPayload({ height_m: 0.001 }))).toThrow(
      PrefecturaError,
    );
  });

  test("rejects observed_at_art missing -03:00 suffix or invalid calendar dates", () => {
    // Arrange, Act & Assert
    expect(() =>
      parsePrefecturaReading(buildValidPayload({ observed_at_art: "2026-11-11T18:00:00Z" })),
    ).toThrow(PrefecturaError);
    expect(() =>
      parsePrefecturaReading(buildValidPayload({ observed_at_art: "2026-11-11T18:00:00-04:00" })),
    ).toThrow(PrefecturaError);
    expect(() =>
      parsePrefecturaReading(buildValidPayload({ observed_at_art: "2026-02-30T10:00:00-03:00" })),
    ).toThrow(PrefecturaError);
    expect(() => parsePrefecturaReading(buildValidPayload({ observed_at_art: 12345 }))).toThrow(
      PrefecturaError,
    );
  });

  test("rejects incorrect source or HTML injection attempts", () => {
    // Arrange, Act & Assert
    expect(() => parsePrefecturaReading(buildValidPayload({ source: "INA" }))).toThrow(
      PrefecturaError,
    );
    expect(() =>
      parsePrefecturaReading(
        buildValidPayload({ source: "Prefectura Naval Argentina<script>alert(1)</script>" }),
      ),
    ).toThrow(PrefecturaError);
    expect(() => parsePrefecturaReading(buildValidPayload({ source: "" }))).toThrow(
      PrefecturaError,
    );
  });
});

describe("isPrefecturaStale & formatPrefecturaLine", () => {
  test("formats fresh reading up to exactly 34 hours", () => {
    // Arrange
    const reading = parsePrefecturaReading(buildValidPayload());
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
    const readingJustBelow = parsePrefecturaReading(buildValidPayload());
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
    const reading = parsePrefecturaReading(buildValidPayload());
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
    const payload = buildValidPayload({ observed_at_art: "2026-11-10T09:00:00-03:00" });
    const reading = parsePrefecturaReading(payload);
    const now = new Date("2026-11-12T12:00:00-03:00");

    // Act
    const line = formatPrefecturaLine(reading, now);

    // Assert
    expect(line).toBe("Prefectura: dato viejo (10/11)");
  });
});
