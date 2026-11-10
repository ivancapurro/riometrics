import { expect, test } from "vitest";

import { requireCity } from "../test/builders";
import {
  ART_TIME_ZONE,
  OPEN_METEO_FORECAST_PATH,
  OPEN_METEO_ORIGIN,
  RAIN_ERROR_TEXT,
  RAIN_FORECAST_DAYS,
  RAIN_LATITUDE,
  RAIN_LONGITUDE,
  RAIN_PLACE_NAME,
  RAIN_TITLE,
} from "./constants";
import { RainForecastError } from "./errors";
import {
  formatRainConsultedLine,
  formatRainDayLine,
  parseRainForecast,
  rainForecastUrl,
} from "./rain-forecast";

const NBSP = "\u00A0";
const WEEK = [
  "2026-10-22",
  "2026-10-23",
  "2026-10-24",
  "2026-10-25",
  "2026-10-26",
  "2026-10-27",
  "2026-10-28",
] as const;
const CONSULT_INSTANT = new Date("2026-10-22T18:17:00.000Z");
const BAD_DATE = "2026-02-31";

test("the only rain point is Paso de la Patria", () => {
  expect(RAIN_PLACE_NAME).toBe("Paso de la Patria");
  expect(RAIN_PLACE_NAME).toBe(requireCity("paso-de-la-patria").name);
  expect(RAIN_TITLE).toBe("Lluvia prevista (7 días)");
  expect(RAIN_ERROR_TEXT).toBe("Sin pronóstico de lluvia");
  expect(RAIN_FORECAST_DAYS).toBe(7);
});

test("the forecast request is one GET to Open-Meteo for Paso de la Patria", () => {
  const url = new URL(rainForecastUrl());

  expect(url.origin).toBe(OPEN_METEO_ORIGIN);
  expect(url.pathname).toBe(OPEN_METEO_FORECAST_PATH);
  expect(url.searchParams.get("latitude")).toBe(String(RAIN_LATITUDE));
  expect(url.searchParams.get("longitude")).toBe(String(RAIN_LONGITUDE));
  expect(url.searchParams.get("daily")).toBe("precipitation_sum");
  expect(url.searchParams.get("forecast_days")).toBe(String(RAIN_FORECAST_DAYS));
  expect(url.searchParams.get("timezone")).toBe(ART_TIME_ZONE);
  expect([...url.searchParams.keys()]).toEqual([
    "latitude",
    "longitude",
    "daily",
    "forecast_days",
    "timezone",
  ]);
});

test("seven days keep 0 and null, and a null is never read as 0", () => {
  const forecast = parseRainForecast(rainPayload([0, null, 12.4, 1, 0.2, 2, 0]));

  expect(forecast.days).toHaveLength(7);
  expect(forecast.days.map((day) => day.millimeters)).toEqual([0, null, 12.4, 1, 0.2, 2, 0]);
  expect(forecast.days.map((day) => day.date)).toEqual([...WEEK]);
});

test("a day of rain stays in millimeters and never becomes a river height", () => {
  const lines = parseRainForecast(rainPayload([0, null, 12.4, 1, 0, 0, 0])).days.map(
    formatRainDayLine,
  );

  expect(lines[0]).toBe(`Paso de la Patria · 22/10: 0${NBSP}mm`);
  expect(lines[1]).toBe("Paso de la Patria · 23/10: sin dato");
  expect(lines[2]).toBe(`Paso de la Patria · 24/10: 12,4${NBSP}mm`);
  expect(lines[1]).not.toContain(`0${NBSP}mm`);
  expect(lines[1]).not.toContain("mm");
  for (const line of lines) {
    expect(line).not.toMatch(/altura|\bcm\b|metros/i);
    expect(line.endsWith(`${NBSP}mm`) || line.endsWith("sin dato")).toBe(true);
  }
});

test("the consult time is the clock in ART", () => {
  expect(formatRainConsultedLine(CONSULT_INSTANT)).toBe("Consultado el 22/10 15:17 (ART).");
});

test.each([
  ["fewer than 7 days", rainPayload([0, 0, 0, 0, 0, 0])],
  ["no daily block", {}],
  ["a negative amount", rainPayload([0, -1, 0, 0, 0, 0, 0])],
  ["an amount that is not a number", rainPayload([0, "1", 0, 0, 0, 0, 0])],
  ["a date that is not a day", rainPayload([0, 0, 0, 0, 0, 0, 0], weekWith(BAD_DATE))],
])("rejects %s", (_label, payload) => {
  expect(() => parseRainForecast(payload)).toThrow(RainForecastError);
});

function rainPayload(
  amounts: readonly unknown[],
  dates: readonly string[] = datesFor(amounts),
): unknown {
  return { daily: { time: [...dates], precipitation_sum: [...amounts] } };
}

function datesFor(amounts: readonly unknown[]): string[] {
  return WEEK.slice(0, amounts.length);
}

function weekWith(badDate: string): string[] {
  return WEEK.map((date, index) => (index === 1 ? badDate : date));
}
