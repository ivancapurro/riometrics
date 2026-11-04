import { describe, expect, test } from "vitest";

import {
  artCalendarDate,
  formatArtClock,
  formatArtStamp,
  instantAtArt,
  isArtMidnight,
  morningAnchor,
} from "./art-time";
import { InvalidArtClockError, InvalidCalendarDateError } from "./errors";

describe("ART clock of a reading", () => {
  test("formats the hour and minute in ART, zero-padded", () => {
    expect(formatArtClock(new Date("2026-10-22T18:17:00.000Z"))).toBe("15:17");
    expect(formatArtClock(new Date("2026-10-22T09:00:00.000Z"))).toBe("06:00");
  });

  test("recognizes the 00:00 ART stamp that INA uses for a whole day", () => {
    expect(isArtMidnight(new Date("2026-10-22T03:00:00.000Z"))).toBe(true);
  });

  test("a stamp one minute off midnight is a real hour", () => {
    expect(isArtMidnight(new Date("2026-10-22T03:01:00.000Z"))).toBe(false);
    expect(formatArtClock(new Date("2026-10-22T03:01:00.000Z"))).toBe("00:01");
  });
});

describe("morning anchor in ART", () => {
  test("06:00 ART on the reading date is 09:00 UTC", () => {
    expect(morningAnchor("2026-10-22").toISOString()).toBe("2026-10-22T09:00:00.000Z");
  });

  test("the ART calendar date changes at 03:00 UTC", () => {
    expect(artCalendarDate(new Date("2026-10-23T02:59:00.000Z"))).toBe("2026-10-22");
    expect(artCalendarDate(new Date("2026-10-23T03:00:00.000Z"))).toBe("2026-10-23");
  });

  test("22:00 ART rolls into the next UTC day", () => {
    expect(instantAtArt("2026-10-22", 22, 0).toISOString()).toBe("2026-10-23T01:00:00.000Z");
  });

  test("formats an instant as ART wall time when the process zone is not Argentina", () => {
    expect(formatArtStamp(new Date("2026-10-22T18:17:00.000Z"))).toBe("22/10 15:17");
  });

  test("formats midnight ART as 00:00", () => {
    expect(formatArtStamp(new Date("2026-10-22T03:00:00.000Z"))).toBe("22/10 00:00");
  });

  test("accepts a leap day", () => {
    expect(morningAnchor("2028-02-29").toISOString()).toBe("2028-02-29T09:00:00.000Z");
  });

  test("formats a year-boundary instant as the ART calendar date", () => {
    expect(formatArtStamp(new Date("2026-01-01T01:00:00.000Z"))).toBe("31/12 22:00");
  });

  test("rejects a calendar date that does not exist", () => {
    expect(() => morningAnchor("2026-02-29")).toThrow(InvalidCalendarDateError);
  });

  test("rejects an hour outside the ART clock", () => {
    expect(() => instantAtArt("2026-10-22", 24, 0)).toThrow(InvalidArtClockError);
  });
});
