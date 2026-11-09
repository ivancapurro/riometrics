import { describe, expect, test } from "vitest";

import {
  calendarDaysBetween,
  formatDayMonthYear,
  formatMonthAbbreviation,
  isMissingDayBetween,
} from "./calendar-date";

describe("formatDayMonthYear", () => {
  test("always prints dd/mm/yyyy, including a November day that looks like February in en-US", () => {
    expect(formatDayMonthYear("2026-11-02")).toBe("02/11/2026");
    expect(formatDayMonthYear("2026-02-11")).toBe("11/02/2026");
  });
});

describe("formatMonthAbbreviation", () => {
  test("names the month in Spanish with three letters", () => {
    expect(formatMonthAbbreviation("2026-08-01")).toBe("ago");
    expect(formatMonthAbbreviation("2026-10-01")).toBe("oct");
  });
});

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
