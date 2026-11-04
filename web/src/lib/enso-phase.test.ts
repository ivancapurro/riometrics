import { describe, expect, test } from "vitest";
import { type EnsoPhase, phaseOf } from "./enso-phase";
import { NoaaPayloadError } from "./errors";

describe("NOAA's alert status names map to one phase each", () => {
  test.each<[string, EnsoPhase]>([
    ["El Niño Advisory", "el-nino-advisory"],
    ["La Niña Advisory", "la-nina-advisory"],
    ["El Niño Watch", "el-nino-watch"],
    ["La Niña Watch", "la-nina-watch"],
    ["Final El Niño Advisory", "ended"],
    ["Final La Niña Advisory", "ended"],
    ["Not Active", "neutral"],
  ])("%s is %s", (statusName, phase) => {
    expect(phaseOf(statusName)).toBe(phase);
  });

  test("an accent or the case of the name does not change the phase", () => {
    expect(phaseOf("El Nino advisory")).toBe("el-nino-advisory");
  });

  test("a status NOAA does not list fails with a payload error", () => {
    expect(() => phaseOf("Something New")).toThrow(NoaaPayloadError);
  });

  test("a name that is only an object property of the map is not a status", () => {
    expect(() => phaseOf("constructor")).toThrow(NoaaPayloadError);
  });
});
