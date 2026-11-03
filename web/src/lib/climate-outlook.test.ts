import { describe, expect, test } from "vitest";
import { climateIssuedLine, climateUpdatedLine, formatDayMonthYear } from "./climate-outlook";
import { CLIMATE_OUTLOOK_DISCLAIMER, CLIMATE_OUTLOOK_ITEMS } from "./constants";

const INA_ITEM = CLIMATE_OUTLOOK_ITEMS[0];
const NOAA_ITEM = CLIMATE_OUTLOOK_ITEMS[1];
const FORBIDDEN_SEPARATORS = ["·", "→"];

describe("formatDayMonthYear", () => {
  test("reads an ISO date as dd/mm/yyyy", () => {
    expect(formatDayMonthYear("2026-10-08")).toBe("08/10/2026");
    expect(formatDayMonthYear("2026-10-16")).toBe("16/10/2026");
  });
});

describe("climate outlook lines", () => {
  test("each source says when it was issued", () => {
    expect(climateIssuedLine(requireItem(INA_ITEM))).toBe("Emitido el 16/10/2026.");
    expect(climateIssuedLine(requireItem(NOAA_ITEM))).toBe("Emitido el 08/10/2026.");
  });

  test("the block says when its text was last updated by hand", () => {
    expect(climateUpdatedLine()).toBe("Contenido actualizado a mano el 03/11/2026.");
  });

  test("the disclaimer says it is a climate outlook and not a height forecast", () => {
    expect(CLIMATE_OUTLOOK_DISCLAIMER).toBe(
      "Es una perspectiva climática, no un pronóstico de altura.",
    );
  });
});

describe("climate outlook sources", () => {
  test("every source links to an https document", () => {
    for (const item of CLIMATE_OUTLOOK_ITEMS) {
      expect(item.url.startsWith("https://")).toBe(true);
      expect(item.linkText.length).toBeGreaterThan(0);
    }
  });

  test("the copy uses no middle dot and no arrow", () => {
    for (const item of CLIMATE_OUTLOOK_ITEMS) {
      for (const separator of FORBIDDEN_SEPARATORS) {
        expect(item.summary).not.toContain(separator);
        expect(item.source).not.toContain(separator);
      }
    }
  });
});

function requireItem<T>(item: T | undefined): T {
  if (item === undefined) {
    throw new Error("missing climate outlook item");
  }
  return item;
}
