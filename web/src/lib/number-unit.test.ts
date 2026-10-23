import { describe, expect, test } from "vitest";

import { formatNumberUnit, NUMBER_UNIT_SEPARATOR } from "./number-unit";

describe("formatNumberUnit", () => {
  test("keeps a number and its unit together with a non-breaking space", () => {
    expect(NUMBER_UNIT_SEPARATOR).toBe("\u00A0");
    expect(formatNumberUnit("7,77", "m")).toBe("7,77\u00A0m");
    expect(formatNumberUnit(12, "cm")).toBe("12\u00A0cm");
    expect(formatNumberUnit(18, "h")).toBe("18\u00A0h");
    expect(formatNumberUnit(2, "días")).toBe("2\u00A0días");
  });
});
