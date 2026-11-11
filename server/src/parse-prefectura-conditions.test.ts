import { describe, expect, test } from "vitest";
import { SOURCE_ATTRIBUTION } from "./constants.js";
import { PrefecturaParseError } from "./errors.js";
import { parsePrefecturaHtml } from "./parse-prefectura.js";
import { buildHtmlDocument, buildPasoRowHtml } from "./test/builders.js";

describe("parsePrefecturaHtml field validation", () => {
  test("rejects height values that contain HTML or script tags", () => {
    // Arrange
    const heightsWithMarkup = [
      "7.09<script>alert(1)</script>",
      "<b>7.09</b>",
      "7.09<img src=x onerror=alert(1)>",
    ];

    for (const height of heightsWithMarkup) {
      const html = buildHtmlDocument(buildPasoRowHtml({ height }));

      // Act & Assert
      expect(() => parsePrefecturaHtml(html)).toThrow(PrefecturaParseError);
    }
  });

  test("strips tags around a valid Fecha Hora and returns only a clean ART timestamp", () => {
    // Arrange
    const html = buildHtmlDocument(
      buildPasoRowHtml({ dateTime: "<script></script><b>09/NOV/26 - 1400</b>" }),
    );

    // Act
    const result = parsePrefecturaHtml(html);

    // Assert
    expect(result.observed_at_art).toBe("2026-11-09T14:00:00-03:00");
    expect(result.observed_at_art).not.toMatch(/<[^>]*>/);
    expect(JSON.stringify(result)).not.toContain("<");
  });

  test("rejects Fecha Hora when leftover text remains after tag stripping", () => {
    // Arrange
    const dateTimesWithLeftoverText = [
      "09/NOV/26 - 1400<script>alert(1)</script>",
      '<img alt="09/NOV/26 - 1400">',
      "injected 09/NOV/26 - 1400",
    ];

    for (const dateTime of dateTimesWithLeftoverText) {
      const html = buildHtmlDocument(buildPasoRowHtml({ dateTime }));

      // Act & Assert
      expect(() => parsePrefecturaHtml(html)).toThrow(PrefecturaParseError);
    }
  });

  test("returns only height_m, observed_at_art, and source, with a constant source and no HTML", () => {
    // Arrange
    const html = buildHtmlDocument(buildPasoRowHtml());

    // Act
    const result = parsePrefecturaHtml(html);

    // Assert
    expect(Object.keys(result).sort()).toEqual(["height_m", "observed_at_art", "source"]);
    expect(result.source).toBe(SOURCE_ATTRIBUTION);
    expect(JSON.stringify(result)).not.toMatch(/<[a-z/]/i);
  });
});
