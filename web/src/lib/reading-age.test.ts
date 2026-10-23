import { describe, expect, test } from "vitest";
import { msAfterMorning } from "../test/builders";
import { MS_PER_HOUR, MS_PER_MINUTE, RECENT_AGE_LABEL } from "./constants";
import { InvalidClockError } from "./errors";
import { formatReadingAge, isStaleReading, readingAgeMs } from "./reading-age";

describe("formatReadingAge", () => {
  test("rounds the age to the nearest hour", () => {
    expect(formatReadingAge(29 * MS_PER_MINUTE)).toBe("hace ~0 h");
    expect(formatReadingAge(30 * MS_PER_MINUTE)).toBe("hace ~1 h");
  });

  test("keeps the hour label through 47 h, including a round up to 48", () => {
    expect(formatReadingAge(47 * MS_PER_HOUR)).toBe("hace ~47 h");
    expect(formatReadingAge(47 * MS_PER_HOUR + 30 * MS_PER_MINUTE)).toBe("hace ~48 h");
  });

  test("from 48 h shows whole days", () => {
    expect(formatReadingAge(48 * MS_PER_HOUR)).toBe("hace 2 días");
    expect(formatReadingAge(71 * MS_PER_HOUR)).toBe("hace 2 días");
    expect(formatReadingAge(72 * MS_PER_HOUR)).toBe("hace 3 días");
  });

  test("a client clock behind the morning reading says recién", () => {
    expect(formatReadingAge(-1)).toBe(RECENT_AGE_LABEL);
    expect(formatReadingAge(-MS_PER_HOUR)).toBe(RECENT_AGE_LABEL);
  });

  test("rejects an age that is not a whole number of milliseconds", () => {
    expect(() => formatReadingAge(1.5)).toThrow(InvalidClockError);
  });
});

describe("isStaleReading", () => {
  test("a reading 34 h old is not stale", () => {
    expect(isStaleReading(34 * MS_PER_HOUR)).toBe(false);
  });

  test("a reading older than 34 h is stale", () => {
    expect(isStaleReading(34 * MS_PER_HOUR + 1)).toBe(true);
  });
});

describe("readingAgeMs", () => {
  test("counts from 06:00 ART of the reading date", () => {
    const now = msAfterMorning(16 * MS_PER_HOUR);
    expect(readingAgeMs("2026-10-22", now)).toBe(16 * MS_PER_HOUR);
  });

  test("rejects an invalid clock", () => {
    expect(() => readingAgeMs("2026-10-22", new Date("nope"))).toThrow(InvalidClockError);
  });
});
