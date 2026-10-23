import { describe, expect, test } from "vitest";
import { msAfterMorning } from "../test/builders";
import { RECENT_AGE_LABEL } from "./constants";
import { InvalidClockError } from "./errors";
import { formatReadingAge, isStaleReading, readingAgeMs } from "./reading-age";

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

describe("formatReadingAge", () => {
  test("rounds the age to the nearest hour", () => {
    expect(formatReadingAge(29 * MINUTE_MS)).toBe("hace ~0 h");
    expect(formatReadingAge(30 * MINUTE_MS)).toBe("hace ~1 h");
  });

  test("keeps the hour label through 47 h, including a round up to 48", () => {
    expect(formatReadingAge(47 * HOUR_MS)).toBe("hace ~47 h");
    expect(formatReadingAge(47 * HOUR_MS + 30 * MINUTE_MS)).toBe("hace ~48 h");
  });

  test("from 48 h shows whole days", () => {
    expect(formatReadingAge(48 * HOUR_MS)).toBe("hace 2 días");
    expect(formatReadingAge(71 * HOUR_MS)).toBe("hace 2 días");
    expect(formatReadingAge(72 * HOUR_MS)).toBe("hace 3 días");
  });

  test("a client clock behind the morning reading says recién", () => {
    expect(formatReadingAge(-1)).toBe(RECENT_AGE_LABEL);
    expect(formatReadingAge(-HOUR_MS)).toBe("recién");
  });

  test("rejects an age that is not a whole number of milliseconds", () => {
    expect(() => formatReadingAge(1.5)).toThrow(InvalidClockError);
  });
});

describe("isStaleReading", () => {
  test("a reading 34 h old is not stale", () => {
    expect(isStaleReading(34 * HOUR_MS)).toBe(false);
  });

  test("a reading older than 34 h is stale", () => {
    expect(isStaleReading(34 * HOUR_MS + 1)).toBe(true);
  });
});

describe("readingAgeMs", () => {
  test("counts from 06:00 ART of the reading date", () => {
    const now = msAfterMorning(16 * HOUR_MS);
    expect(readingAgeMs("2026-10-22", now)).toBe(16 * HOUR_MS);
  });

  test("rejects an invalid clock", () => {
    expect(() => readingAgeMs("2026-10-22", new Date("nope"))).toThrow(InvalidClockError);
  });
});
