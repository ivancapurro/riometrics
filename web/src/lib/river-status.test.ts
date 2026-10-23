import { describe, expect, test } from "vitest";

import { InvalidHeightError } from "./errors";
import { riverStatus } from "./river-status";

describe("riverStatus", () => {
  test("a level below 6,50 m is Normal", () => {
    expect(riverStatus("6,49")).toBe("Normal");
    expect(riverStatus("6.49")).toBe("Normal");
    expect(riverStatus(649)).toBe("Normal");
  });

  test("6,50 m is already Alerta", () => {
    expect(riverStatus("6,50")).toBe("Alerta");
    expect(riverStatus("6.50")).toBe("Alerta");
    expect(riverStatus(650)).toBe("Alerta");
  });

  test("6,99 m is still Alerta", () => {
    expect(riverStatus("6,99")).toBe("Alerta");
    expect(riverStatus("6.99")).toBe("Alerta");
    expect(riverStatus(699)).toBe("Alerta");
  });

  test("7,00 m is already Evacuación", () => {
    expect(riverStatus("7,00")).toBe("Evacuación");
    expect(riverStatus("7.00")).toBe("Evacuación");
    expect(riverStatus(700)).toBe("Evacuación");
  });

  test("the sample height 7,77 m is Evacuación", () => {
    expect(riverStatus("7,77")).toBe("Evacuación");
    expect(riverStatus(777)).toBe("Evacuación");
  });

  test("a negative level is Normal", () => {
    expect(riverStatus("-0,20")).toBe("Normal");
    expect(riverStatus(-20)).toBe("Normal");
  });

  test("rejects a fractional number instead of treating it as meters", () => {
    expect(() => riverStatus(6.5)).toThrow(InvalidHeightError);
  });
});
