import { describe, expect, test } from "vitest";
import { cityFactory } from "../test/builders";
import { InvalidHeightError } from "./errors";
import { riverStatus } from "./river-status";

const LEVELS = cityFactory().levels;
const BELOW = "Debajo del nivel de alerta";
const ALERT = "Sobre nivel de alerta";
const EVACUATION = "Sobre nivel de evacuación";

describe("riverStatus", () => {
  test("a level below 6,50 m is below the alert level", () => {
    expect(riverStatus("6,49", LEVELS)?.label).toBe(BELOW);
    expect(riverStatus("6.49", LEVELS)?.label).toBe(BELOW);
    expect(riverStatus(649, LEVELS)?.label).toBe(BELOW);
  });

  test("6,50 m is already above the alert level", () => {
    expect(riverStatus("6,50", LEVELS)?.label).toBe(ALERT);
    expect(riverStatus("6.50", LEVELS)?.label).toBe(ALERT);
    expect(riverStatus(650, LEVELS)?.label).toBe(ALERT);
  });

  test("6,99 m is still above the alert level only", () => {
    expect(riverStatus("6,99", LEVELS)?.label).toBe(ALERT);
    expect(riverStatus("6.99", LEVELS)?.label).toBe(ALERT);
    expect(riverStatus(699, LEVELS)?.label).toBe(ALERT);
  });

  test("7,00 m is already above the evacuation level", () => {
    expect(riverStatus("7,00", LEVELS)?.label).toBe(EVACUATION);
    expect(riverStatus("7.00", LEVELS)?.label).toBe(EVACUATION);
    expect(riverStatus(700, LEVELS)?.label).toBe(EVACUATION);
  });

  test("the sample height 7,77 m is above the evacuation level", () => {
    expect(riverStatus("7,77", LEVELS)?.label).toBe(EVACUATION);
    expect(riverStatus(777, LEVELS)?.label).toBe(EVACUATION);
  });

  test("a negative level is below the alert level", () => {
    expect(riverStatus("-0,20", LEVELS)?.label).toBe(BELOW);
    expect(riverStatus(-20, LEVELS)?.label).toBe(BELOW);
  });

  test("each status keeps its level key for the color", () => {
    expect(riverStatus(649, LEVELS)?.level).toBe("below");
    expect(riverStatus(650, LEVELS)?.level).toBe("alert");
    expect(riverStatus(700, LEVELS)?.level).toBe("evacuation");
  });

  test("a city without levels has no status at any height", () => {
    expect(riverStatus(777, null)).toBeNull();
    expect(riverStatus("7,77", null)).toBeNull();
  });

  test("a level that is not a height is rejected before the status", () => {
    expect(() => riverStatus(6.5, LEVELS)).toThrow(InvalidHeightError);
  });
});
