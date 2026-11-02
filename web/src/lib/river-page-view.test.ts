import { describe, expect, test, vi } from "vitest";
import { msAfterMorning, pageInput, reading } from "../test/builders";
import { morningAnchor } from "./art-time";
import {
  EMPTY_READINGS_TEXT,
  MS_PER_DAY,
  MS_PER_HOUR,
  RECENT_AGE_LABEL,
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
    expect(view.statusLabel).toBe("Evacuación");
    expect(view.readingDayMonth).toBe("22/10");
    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace ~16 h");
    expect(view.trendLine).toBeNull();
    expect(view.clockSkewMs).toBeNull();
    expect(view.referenceLevelsLine).toBe(formatReferenceLevelsLine());
    expect(view.verificationLine).toBe(`${VERIFICATION_LABEL}: 22/10 15:17 (ART)`);
    expect(view.staleWarning).toBeNull();
  });

  test("says the river rose 12 cm since the previous day", () => {
    const view = asReading(buildRiverPageView(pageInput({ trendBase: PREVIOUS })));

    expect(view.trendLine).toBe("sube 12 cm desde el 21/10");
  });

  test("says the river fell 5 cm since the previous day", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({ trendBase: reading({ height: "7,82", calendarDate: "2026-10-21" }) }),
      ),
    );

    expect(view.trendLine).toBe("baja 5 cm desde el 21/10");
  });

  test("says the river is level with the previous day", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({ trendBase: reading({ height: "7,77", calendarDate: "2026-10-21" }) }),
      ),
    );

    expect(view.trendLine).toBe("igual desde el 21/10");
  });

  test("keeps height and status when the reading is stale", () => {
    const view = asReading(
      buildRiverPageView(
        pageInput({ now: msAfterMorning(34 * MS_PER_HOUR + 1), trendBase: PREVIOUS }),
      ),
    );

    expect(view.staleWarning).toBe(formatStaleWarning(READING_DATE));
    expect(view.heightLabel).toBe("7,77 m");
    expect(view.statusLabel).toBe("Evacuación");
    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace ~34 h");
    expect(view.trendLine).toBe("sube 12 cm desde el 21/10");
  });

  test("does not warn at exactly 34 h", () => {
    const view = asReading(
      buildRiverPageView(pageInput({ now: msAfterMorning(34 * MS_PER_HOUR) })),
    );

    expect(view.staleWarning).toBeNull();
    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace ~34 h");
  });

  test("from 48 h the morning line is in days and the reading is stale", () => {
    const view = asReading(
      buildRiverPageView(pageInput({ now: msAfterMorning(48 * MS_PER_HOUR) })),
    );

    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace 2 días");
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
      "Dato viejo: la última lectura del INA es del 01/09. La altura real puede ser otra.",
    );
    expect(view.morningReadingLine).toBe(
      `Lectura matinal del 01/09 · hace ${formatNumberUnit(FIFTY_ONE_DAYS, "días")}`,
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

      expect(view.morningReadingLine).toBe(`Lectura matinal del 22/10 · ${RECENT_AGE_LABEL}`);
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
    expect(view.statusLabel).toBe("Evacuación");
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
      referenceLevelsLine: formatReferenceLevelsLine(),
      verificationLine: null,
    });
  });

  test.each([
    ["6,49", "6,49 m", "Normal"],
    ["6,50", "6,50 m", "Alerta"],
    ["6,99", "6,99 m", "Alerta"],
    ["7,00", "7,00 m", "Evacuación"],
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
    expect(view.statusLabel).toBe(statusLabel);
    expect(view.verificationLine).toBeNull();
  });
});
