import { describe, expect, test } from "vitest";

import { InvalidHeightError } from "./errors";
import { formatHeightMeters, parseHeightCentimeters } from "./height-centimeters";

describe("parseHeightCentimeters", () => {
  test("parses a dot decimal and a comma decimal to the same centimeters", () => {
    expect(parseHeightCentimeters("7.77")).toBe(777);
    expect(parseHeightCentimeters("7,77")).toBe(777);
  });

  test("treats one fractional digit as tenths of a meter", () => {
    expect(parseHeightCentimeters("6,5")).toBe(650);
    expect(parseHeightCentimeters("6.5")).toBe(650);
  });

  test("parses a whole number of meters as exact centimeters", () => {
    expect(parseHeightCentimeters("7")).toBe(700);
    expect(parseHeightCentimeters("0")).toBe(0);
  });

  test("parses the level boundaries as centimeters", () => {
    expect(parseHeightCentimeters("6,49")).toBe(649);
    expect(parseHeightCentimeters("6,50")).toBe(650);
    expect(parseHeightCentimeters("6,99")).toBe(699);
    expect(parseHeightCentimeters("7,00")).toBe(700);
  });

  test("7,00 m is 700 cm", () => {
    expect(parseHeightCentimeters("7,00")).toBe(700);
    expect(parseHeightCentimeters("7.00")).toBe(700);
    expect(formatHeightMeters(700)).toBe("7,00 m");
  });

  test("uses the decimal text when float multiplication falls short", () => {
    expect(4.1 * 100).toBeLessThan(410);
    expect(1.15 * 100).toBeLessThan(115);
    expect(parseHeightCentimeters("4.10")).toBe(410);
    expect(parseHeightCentimeters("4.1")).toBe(410);
    expect(parseHeightCentimeters("1.15")).toBe(115);
    expect(parseHeightCentimeters("1,15")).toBe(115);
  });

  test("parses a negative level as centimeters", () => {
    expect(parseHeightCentimeters("-0,20")).toBe(-20);
    expect(formatHeightMeters(-20)).toBe("-0,20 m");
  });

  test("rejects a leading zero", () => {
    expect(() => parseHeightCentimeters("01,50")).toThrow(InvalidHeightError);
  });

  test("rejects fractional precision past centimeters", () => {
    expect(() => parseHeightCentimeters("7,777")).toThrow(InvalidHeightError);
    expect(() => parseHeightCentimeters("1.234")).toThrow(InvalidHeightError);
  });

  test("rejects blank text, exponents, signs, and spaces", () => {
    expect(() => parseHeightCentimeters("")).toThrow(InvalidHeightError);
    expect(() => parseHeightCentimeters("1e2")).toThrow(InvalidHeightError);
    expect(() => parseHeightCentimeters("+7,77")).toThrow(InvalidHeightError);
    expect(() => parseHeightCentimeters(" 7,77")).toThrow(InvalidHeightError);
    expect(() => parseHeightCentimeters("7,77 ")).toThrow(InvalidHeightError);
  });
});

describe("formatHeightMeters", () => {
  test("formats centimeters with a comma and two decimals", () => {
    expect(formatHeightMeters(777)).toBe("7,77 m");
    expect(formatHeightMeters(650)).toBe("6,50 m");
    expect(formatHeightMeters(700)).toBe("7,00 m");
    expect(formatHeightMeters(649)).toBe("6,49 m");
  });

  test("rejects a fractional centimeter count", () => {
    expect(() => formatHeightMeters(6.5)).toThrow(InvalidHeightError);
  });
});
