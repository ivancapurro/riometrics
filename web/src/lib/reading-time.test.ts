import { describe, expect, test } from "vitest";

import { reading } from "../test/builders";
import { morningAnchor } from "./art-time";
import { readingAnchor, readingTimePhrase } from "./reading-time";

const MIDNIGHT_ART_STAMP = "2026-10-22T03:00:00.000Z";
const NOON_ART_STAMP = "2026-10-22T15:00:00.000Z";
const HALF_PAST_MIDNIGHT_ART_STAMP = "2026-10-22T03:30:00.000Z";
const SIX_AM_ART_STAMP = "2026-10-22T09:00:00.000Z";

describe("reading time with the INA 00:00 stamp", () => {
  test("a reading stamped 00:00 ART says por la mañana, never a clock hour", () => {
    const phrase = readingTimePhrase(reading({ observedAtUtc: MIDNIGHT_ART_STAMP }));

    expect(phrase).toBe("por la mañana");
    expect(phrase).not.toContain("a las");
  });

  test("a reading without any stamp says por la mañana too", () => {
    expect(readingTimePhrase(reading())).toBe("por la mañana");
  });

  test("a midnight reading is anchored at 06:00 ART, the morning of its date", () => {
    expect(readingAnchor(reading({ observedAtUtc: MIDNIGHT_ART_STAMP })).toISOString()).toBe(
      morningAnchor("2026-10-22").toISOString(),
    );
  });
});

describe("reading time without the 00:00 stamp", () => {
  test("a reading stamped at noon ART shows the real hour", () => {
    expect(readingTimePhrase(reading({ observedAtUtc: NOON_ART_STAMP }))).toBe("a las 12:00");
  });

  test("a reading stamped 00:30 ART is a real hour, not the daily stamp", () => {
    expect(readingTimePhrase(reading({ observedAtUtc: HALF_PAST_MIDNIGHT_ART_STAMP }))).toBe(
      "a las 00:30",
    );
  });

  test("a reading stamped 06:00 ART shows that real hour, zero-padded", () => {
    expect(readingTimePhrase(reading({ observedAtUtc: SIX_AM_ART_STAMP }))).toBe("a las 06:00");
  });

  test("the age of a real-hour reading counts from its own stamp", () => {
    expect(readingAnchor(reading({ observedAtUtc: NOON_ART_STAMP })).toISOString()).toBe(
      NOON_ART_STAMP,
    );
  });
});
