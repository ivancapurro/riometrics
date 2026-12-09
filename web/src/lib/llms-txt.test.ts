import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

import { cityCanonicalUrl } from "./city-metadata";
import { CITIES, PREFECTURA_SOURCE, SITE_ORIGIN, UNOFFICIAL_NOTICE_TEXT } from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import { NUMBER_UNIT_SEPARATOR } from "./number-unit";
import { siglaLabel } from "./siglas";
import type { City, CityLevels } from "./types";

const LLMS_TXT_PATH = fileURLToPath(new URL("../../public/llms.txt", import.meta.url));
const EXPECTED_CITY_COUNT = 13;
const HOME_CANONICAL_URL = `${SITE_ORIGIN}/`;
const HOME_CANONICAL_URL_PATTERN = new RegExp(`${escapeRegExp(HOME_CANONICAL_URL)}(?=[\\s)\\]]|$)`);
const CANONICAL_CITY_URL_PATTERN = new RegExp(
  `${escapeRegExp(SITE_ORIGIN)}/ciudad/([^\\s)\\]]+)`,
  "g",
);
const ANY_CITY_PATH_PATTERN = /\/ciudad\/([^\s)\]]+)/g;
const BANNED_FLOOD_WORDS_PATTERN = /récord|máximo histórico|la mayor|superó/i;
const FULL_DISCLAIMER_TEXT = `${UNOFFICIAL_NOTICE_TEXT} Seguí a Defensa Civil y al Municipio de cada localidad.`;
const REQUIRED_TIMEZONE_CONVENTION = "ART";
const REQUIRED_UTC_OFFSET = "UTC-03:00";
const REQUIRED_SOURCES = [
  siglaLabel("INA"),
  PREFECTURA_SOURCE,
  "NOAA (Climate Prediction Center, ENSO)",
  "NASA Worldview (GIBS)",
  "Open-Meteo",
] as const;

test("web/public/llms.txt exists and contains non-empty valid UTF-8 text", () => {
  // Arrange
  const exists = existsSync(LLMS_TXT_PATH);

  // Act
  const bytes = readFileSync(LLMS_TXT_PATH);
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);

  // Assert
  expect(exists).toBe(true);
  expect(decoded.trim().length).toBeGreaterThan(0);
});

test("lists the home canonical URL and all 13 city canonical URLs in CITIES order without unknown slugs", () => {
  // Arrange
  const content = readLlmsTxt();
  const expectedSlugs = CITIES.map((city) => city.slug);

  // Act
  const hasHomeUrl = HOME_CANONICAL_URL_PATTERN.test(content);
  const canonicalSlugs = captureAll(content, CANONICAL_CITY_URL_PATTERN);
  const allCityPathSlugs = captureAll(content, ANY_CITY_PATH_PATTERN);

  // Assert
  expect(hasHomeUrl).toBe(true);
  expect(expectedSlugs).toHaveLength(EXPECTED_CITY_COUNT);
  expect(canonicalSlugs).toEqual(expectedSlugs);
  expect(new Set(canonicalSlugs).size).toBe(EXPECTED_CITY_COUNT);
  expect(allCityPathSlugs).toEqual(expectedSlugs);
});

test("documents each city's name, river, province, and INA reference levels matching CITIES", () => {
  // Arrange
  const lines = readLlmsTxt().split(/\r?\n/);

  // Act & Assert
  for (const city of CITIES) {
    const line = requireCityLine(lines, city);
    const levels = requireCityLevels(city);
    expect(line).toContain(city.name);
    expect(line).toContain(city.river);
    expect(line).toContain(city.province);
    expect(line).toContain(formatPlainMeters(levels.alertCm));
    expect(line).toContain(formatPlainMeters(levels.evacuationCm));
  }
});

test("includes the unofficial notice, Defensa Civil referral, ART convention, and all required data sources", () => {
  // Arrange
  const content = readLlmsTxt();

  // Act & Assert
  expect(content).toContain(UNOFFICIAL_NOTICE_TEXT);
  expect(content).toContain(FULL_DISCLAIMER_TEXT);
  expect(content).toContain(REQUIRED_TIMEZONE_CONVENTION);
  expect(content).toContain(REQUIRED_UTC_OFFSET);
  for (const source of REQUIRED_SOURCES) {
    expect(content).toContain(source);
  }
});

test("does not contain banned flood sensationalism words", () => {
  // Arrange
  const content = readLlmsTxt();

  // Act
  const match = content.match(BANNED_FLOOD_WORDS_PATTERN);

  // Assert
  expect(match).toBeNull();
});

function readLlmsTxt(): string {
  if (!existsSync(LLMS_TXT_PATH)) {
    throw new Error(`Expected static file at ${LLMS_TXT_PATH}`);
  }
  return readFileSync(LLMS_TXT_PATH, "utf8");
}

function captureAll(text: string, pattern: RegExp): string[] {
  const matcher = new RegExp(pattern.source, pattern.flags);
  const matches: string[] = [];
  for (const hit of text.matchAll(matcher)) {
    const captured = hit[1];
    if (captured !== undefined) {
      matches.push(captured);
    }
  }
  return matches;
}

function requireCityLine(lines: readonly string[], city: City): string {
  const canonicalUrl = cityCanonicalUrl(city.slug);
  const match = lines.find((line) => line.includes(canonicalUrl));
  if (match === undefined) {
    throw new Error(`Missing line for city ${city.slug} (${canonicalUrl}) in llms.txt`);
  }
  return match;
}

function requireCityLevels(city: City): CityLevels {
  if (city.levels === null) {
    throw new Error(`City ${city.slug} in CITIES is missing reference levels`);
  }
  return city.levels;
}

function formatPlainMeters(centimeters: number): string {
  return formatHeightMeters(centimeters).replaceAll(NUMBER_UNIT_SEPARATOR, " ");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
