import { describe, expect, test } from "vitest";

import { calendarDaysBetween, isMissingDayBetween } from "./calendar-date";

describe("calendarDaysBetween", () => {
  test("counts two days from 30 September to 2 October", () => {
    expect(calendarDaysBetween("2026-10-02", "2026-09-30")).toBe(2);
  });

  test("counts one day from 31 December to 1 January", () => {
    expect(calendarDaysBetween("2027-01-01", "2026-12-31")).toBe(1);
  });
});

describe("isMissingDayBetween", () => {
  test("the next calendar day is present and a skipped day is missing", () => {
    expect(isMissingDayBetween("2026-10-19", "2026-10-20")).toBe(false);
    expect(isMissingDayBetween("2026-10-19", "2026-10-21")).toBe(true);
  });
});
