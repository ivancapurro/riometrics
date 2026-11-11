import { describe, expect, test } from "vitest";

import { MS_PER_HOUR, PREFECTURA_API_ORIGIN, PREFECTURA_STALE_AFTER_HOURS } from "./constants";
import { PrefecturaError } from "./errors";
import {
  formatPrefecturaLine,
  isPrefecturaStale,
  parsePrefecturaReading,
  prefecturaApiUrl,
} from "./prefectura";

type PrefecturaPayload = {
  height_m: unknown;
  observed_at_art: unknown;
  source: unknown;
};

function buildValidPayload(overrides: Partial<PrefecturaPayload> = {}): PrefecturaPayload {
  return {
    height_m: 6.98,
    observed_at_art: "2026-11-11T18:00:00-03:00",
    source: "Prefectura Naval Argentina",
    ...overrides,
  };
}

describe("prefecturaApiUrl", () => {
  test("builds the default endpoint from PREFECTURA_API_ORIGIN", () => {
    // Arrange & Act
    const url = prefecturaApiUrl();

    // Assert
    expect(url).toBe("https://riometrics-server.vercel.app/api/prefectura");
    expect(url).toBe(`${PREFECTURA_API_ORIGIN}/api/prefectura`);
  });

  test("respects an overridden origin", () => {
    // Arrange & Act
    const url = prefecturaApiUrl("http://localhost:3000");

    // Assert
    expect(url).toBe("http://localhost:3000/api/prefectura");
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
