import { describe, expect, test, vi } from "vitest";
import { cityFactory, msAfterMorning, pageInput, reading, requireCity } from "../test/builders";
import { morningAnchor } from "./art-time";
import {
  EMPTY_READINGS_TEXT,
  INA_READING_NOTE_TAIL,
  MS_PER_DAY,
  MS_PER_HOUR,
  RECENT_AGE_LABEL,
  STATUS_ALERT_TEXT,
  STATUS_BELOW_TEXT,
  STATUS_EVACUATION_TEXT,
  VERIFICATION_LABEL,
} from "./constants";
import { formatNumberUnit } from "./number-unit";
import { formatReferenceLevelsLine } from "./reference-levels";
import { buildRiverPageView } from "./river-page-view";
import { formatStaleWarning } from "./stale-warning";
import type { RiverPageView } from "./types";

const READING_DATE = "2026-10-22";
const FIFTY_ONE_DAY_READING = "2026-09-01";
const FIFTY_ONE_DAYS = 51;
const PREVIOUS = reading({ height: "7,65", calendarDate: "2026-10-21" });
const LEVELS = cityFactory().levels;

function asReading(view: RiverPageView) {
  expect(view.kind).toBe("reading");
  if (view.kind !== "reading") {
    throw new Error("expected a reading view");
  }
  return view;
}

describe("buildRiverPageView", () => {
  test("shows the fresh 7,77 m evacuation reading without a stale warning", () => {
    const view = asReading(buildRiverPageView(pageInput()));

    expect(view.heightLabel).toBe("7,77 m");
    expect(view.status?.label).toBe(STATUS_EVACUATION_TEXT);
    expect(view.morningReadingLine).toBe(
      `Medido el 22/10 por la mañana, hace ~16 h ${INA_READING_NOTE_TAIL}`,
    );
    expect(view.trendLine).toBeNull();
    expect(view.clockSkewMs).toBeNull();
    expect(view.referenceLevelsLine).toBe(formatReferenceLevelsLine(LEVELS));
    expect(view.verificationLine).toBe(`${VERIFICATION_LABEL}: 22/10 15:17 (ART)`);
    expect(view.staleWarning).toBeNull();
  });

  test("a reading with a real hour says its clock time and ages from that stamp", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({
          reading: reading({ observedAtUtc: "2026-10-22T15:00:00.000Z" }),
          now: new Date("2026-10-22T18:00:00.000Z"),
        }),
      ),
    );

    expect(view.morningReadingLine).toBe(
      `Medido el 22/10 a las 12:00, hace ~${formatNumberUnit(3, "h")} ${INA_READING_NOTE_TAIL}`,
    );
  });

  test("sets INA sourceLine with clock hour, primarySource ina, and null prefecturaTrendLine", () => {
    // Arrange
    const input = pageInput({
      reading: reading({ observedAtUtc: "2026-10-22T15:00:00.000Z" }),
      now: new Date("2026-10-22T18:00:00.000Z"),
    });

    // Act
    const view = asReading(buildRiverPageView(input));

    // Assert
    expect(view).toMatchObject({
      primarySource: "ina",
      sourceLine: "INA · 22/10 12:00 (ART)",
      prefecturaTrendLine: null,
    });
  });

  test("sets INA sourceLine without hour when reading has no real clock stamp and keeps morningReadingLine", () => {
    // Arrange
    const input = pageInput();

    // Act
    const view = asReading(buildRiverPageView(input));

    // Assert
    expect(view).toMatchObject({
      primarySource: "ina",
      sourceLine: "INA · 22/10",
      prefecturaTrendLine: null,
      morningReadingLine: `Medido el 22/10 por la mañana, hace ~16\u00A0h ${INA_READING_NOTE_TAIL}`,
    });
  });

  test("says the river rose 12 cm since the previous day", () => {
    const view = asReading(buildRiverPageView(pageInput({ trendBase: PREVIOUS })));

    expect(view.trendLine).toBe("Subió 12 cm desde el 21/10");
  });

  test("says the river fell 5 cm since the previous day", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({ trendBase: reading({ height: "7,82", calendarDate: "2026-10-21" }) }),
      ),
    );

    expect(view.trendLine).toBe("Bajó 5 cm desde el 21/10");
  });

  test("says the river is level with the previous day", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({ trendBase: reading({ height: "7,77", calendarDate: "2026-10-21" }) }),
      ),
    );

    expect(view.trendLine).toBe("Igual desde el 21/10");
  });

  test("keeps height and status when the reading is stale", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({ now: msAfterMorning(40 * MS_PER_HOUR + 1), trendBase: PREVIOUS }),
      ),
    );

    expect(view.staleWarning).toBe(formatStaleWarning(READING_DATE));
    expect(view.heightLabel).toBe("7,77 m");
    expect(view.status?.label).toBe(STATUS_EVACUATION_TEXT);
    expect(view.morningReadingLine).toBe(
      `Medido el 22/10 por la mañana, hace ~40 h ${INA_READING_NOTE_TAIL}`,
    );
    expect(view.trendLine).toBe("Subió 12 cm desde el 21/10");
  });

  test("does not warn at exactly 40 h", () => {
    const view = asReading(
      buildRiverPageView(pageInput({ now: msAfterMorning(40 * MS_PER_HOUR) })),
    );

    expect(view.staleWarning).toBeNull();
    expect(view.morningReadingLine).toBe(
      `Medido el 22/10 por la mañana, hace ~40 h ${INA_READING_NOTE_TAIL}`,
    );
  });

  test("from 48 h the morning line is in days and the reading is stale", () => {
    const view = asReading(
      buildRiverPageView(pageInput({ now: msAfterMorning(48 * MS_PER_HOUR) })),
    );

    expect(view.morningReadingLine).toBe(
      `Medido el 22/10 por la mañana, hace 2 días ${INA_READING_NOTE_TAIL}`,
    );
    expect(view.staleWarning).toBe(formatStaleWarning(READING_DATE));
  });

  test("a reading 51 days old names that ART date in the stale warning", () => {
    const now = new Date(
      morningAnchor(FIFTY_ONE_DAY_READING).getTime() + FIFTY_ONE_DAYS * MS_PER_DAY,
    );
    const view = asReading(
      buildRiverPageView(
        pageInput({
          reading: reading({ calendarDate: FIFTY_ONE_DAY_READING }),
          now,
          trendBase: null,
          verification: null,
        }),
      ),
    );

    expect(view.staleWarning).toBe(
      "Dato viejo: el INA no publicó la lectura de hoy, la altura real puede ser otra.",
    );
    expect(view.morningReadingLine).toBe(
      `Medido el 01/09 por la mañana, hace ${formatNumberUnit(FIFTY_ONE_DAYS, "días")} ${INA_READING_NOTE_TAIL}`,
    );
  });

  test("a client clock behind the morning reading says recién without logging", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const view = asReading(
        buildRiverPageView(
          pageInput({ now: new Date("2026-10-22T08:00:00.000Z"), verification: null }),
        ),
      );

      expect(view.morningReadingLine).toBe(
        `Medido el 22/10 por la mañana, ${RECENT_AGE_LABEL} ${INA_READING_NOTE_TAIL}`,
      );
      expect(view.clockSkewMs).toBe(MS_PER_HOUR);
      expect(view.staleWarning).toBeNull();
      expect(view.heightLabel).toBe("7,77 m");
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  test("a failed check 20 h later still shows the height and says the check failed", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({
          now: msAfterMorning(20 * MS_PER_HOUR),
          verification: { at: new Date("2026-10-22T18:17:00.000Z"), outcome: "failed" },
        }),
      ),
    );

    expect(view.heightLabel).toBe("7,77 m");
    expect(view.status?.label).toBe(STATUS_EVACUATION_TEXT);
    expect(view.staleWarning).toBeNull();
    expect(view.verificationLine).toBe(`${VERIFICATION_LABEL} falló: 22/10 15:17 (ART)`);
  });

  test("a check with no new INA rows says so", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({
          now: msAfterMorning(20 * MS_PER_HOUR),
          verification: { at: new Date("2026-10-22T18:17:00.000Z"), outcome: "no-new-rows" },
        }),
      ),
    );

    expect(view.verificationLine).toBe(
      `${VERIFICATION_LABEL}: sin datos nuevos del INA (22/10 15:17 ART)`,
    );
    expect(view.staleWarning).toBeNull();
  });

  test("a check that rejected every row says the verification had problems", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({
          now: msAfterMorning(20 * MS_PER_HOUR),
          verification: { at: new Date("2026-10-22T18:17:00.000Z"), outcome: "rejected-rows" },
        }),
      ),
    );

    expect(view.verificationLine).toBe(`${VERIFICATION_LABEL} con problemas: 22/10 15:17 (ART)`);
  });

  test("no reading says the INA has no recent readings and hides height and status", () => {
    const view = buildRiverPageView(
      pageInput({ reading: null, now: msAfterMorning(MS_PER_HOUR), verification: null }),
    );

    expect(view).toEqual({
      kind: "empty",
      emptyMessage: EMPTY_READINGS_TEXT,
      referenceLevelsLine: formatReferenceLevelsLine(LEVELS),
      verificationLine: null,
    });
  });

  test.each([
    ["6,49", "6,49 m", STATUS_BELOW_TEXT],
    ["6,50", "6,50 m", STATUS_ALERT_TEXT],
    ["6,99", "6,99 m", STATUS_ALERT_TEXT],
    ["7,00", "7,00 m", STATUS_EVACUATION_TEXT],
  ] as const)("maps %s to %s and %s", (height, heightLabel, statusLabel) => {
    const view = asReading(
      buildRiverPageView(
        pageInput({
          reading: reading({ height }),
          now: msAfterMorning(MS_PER_HOUR),
          verification: null,
        }),
      ),
    );

    expect(view.heightLabel).toBe(heightLabel);
    expect(view.status?.label).toBe(statusLabel);
    expect(view.verificationLine).toBeNull();
  });
});

describe("buildRiverPageView by city", () => {
  test("a city without levels shows the height and no status or level line", () => {
    const view = asReading(buildRiverPageView(pageInput({ levels: null, trendBase: PREVIOUS })));

    expect(view.heightLabel).toBe("7,77\u00a0m");
    expect(view.status).toBeNull();
    expect(view.referenceLevelsLine).toBeNull();
    expect(view.trendLine).toBe("Subió 12\u00a0cm desde el 21/10");
  });

  test("the same height reads against the levels of the city it belongs to", () => {
    const formosa = requireCity("formosa").levels;
    const view = asReading(buildRiverPageView(pageInput({ levels: formosa })));

    expect(view.status?.label).toBe(STATUS_BELOW_TEXT);
    expect(view.referenceLevelsLine).toBe(formatReferenceLevelsLine(formosa));
  });

  test("an empty city without levels has no reference line", () => {
    const view = buildRiverPageView(
      pageInput({
        reading: null,
        levels: null,
        now: msAfterMorning(MS_PER_HOUR),
        verification: null,
      }),
    );

    expect(view).toEqual({
      kind: "empty",
      emptyMessage: EMPTY_READINGS_TEXT,
      referenceLevelsLine: null,
      verificationLine: null,
    });
  });
});
