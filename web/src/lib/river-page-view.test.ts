import { describe, expect, test } from "vitest";
import { msAfterMorning, reading, succeededVerification } from "../test/builders";
import { buildRiverPageView } from "./river-page-view";
import type { RiverPageView } from "./types";

const HOUR_MS = 3_600_000;
const REFERENCE = "Alerta 6,50 m · Evacuación 7,00 m (fuente: INA)";
const STALE = "Dato viejo: el INA no publicó la lectura de hoy. La altura real puede ser otra.";

function asReading(view: RiverPageView) {
  expect(view.kind).toBe("reading");
  if (view.kind !== "reading") {
    throw new Error("expected a reading view");
  }
  return view;
}

describe("buildRiverPageView", () => {
  test("shows the fresh 7,77 m evacuation reading without a stale warning", () => {
    const view = asReading(
      buildRiverPageView(reading(), msAfterMorning(16 * HOUR_MS), succeededVerification()),
    );

    expect(view.heightLabel).toBe("7,77 m");
    expect(view.statusLabel).toBe("Evacuación");
    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace ~16 h");
    expect(view.referenceLevelsLine).toBe(REFERENCE);
    expect(view.verificationLine).toBe("Última verificación: 22/10 15:17 (ART)");
    expect(view.staleWarning).toBeNull();
  });

  test("keeps height and status when the reading is stale", () => {
    const view = asReading(
      buildRiverPageView(reading(), msAfterMorning(34 * HOUR_MS + 1), succeededVerification()),
    );

    expect(view.staleWarning).toBe(STALE);
    expect(view.heightLabel).toBe("7,77 m");
    expect(view.statusLabel).toBe("Evacuación");
    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace ~34 h");
  });

  test("does not warn at exactly 34 h", () => {
    const view = asReading(
      buildRiverPageView(reading(), msAfterMorning(34 * HOUR_MS), succeededVerification()),
    );

    expect(view.staleWarning).toBeNull();
    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace ~34 h");
  });

  test("from 48 h the morning line is in days and the reading is stale", () => {
    const view = asReading(
      buildRiverPageView(reading(), msAfterMorning(48 * HOUR_MS), succeededVerification()),
    );

    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace 2 días");
    expect(view.staleWarning).toBe(STALE);
  });

  test("a failed check 20 h later still shows the height and says the check failed", () => {
    const view = asReading(
      buildRiverPageView(reading(), msAfterMorning(20 * HOUR_MS), {
        at: new Date("2026-10-22T18:17:00.000Z"),
        outcome: "failed",
      }),
    );

    expect(view.heightLabel).toBe("7,77 m");
    expect(view.statusLabel).toBe("Evacuación");
    expect(view.staleWarning).toBeNull();
    expect(view.verificationLine).toBe("Última verificación falló: 22/10 15:17 (ART)");
  });

  test("a check with no new INA rows says so", () => {
    const view = asReading(
      buildRiverPageView(reading(), msAfterMorning(20 * HOUR_MS), {
        at: new Date("2026-10-22T18:17:00.000Z"),
        outcome: "no-new-rows",
      }),
    );

    expect(view.verificationLine).toBe(
      "Última verificación: sin datos nuevos del INA (22/10 15:17 ART)",
    );
    expect(view.staleWarning).toBeNull();
  });

  test("a check that rejected every row says the verification had problems", () => {
    const view = asReading(
      buildRiverPageView(reading(), msAfterMorning(20 * HOUR_MS), {
        at: new Date("2026-10-22T18:17:00.000Z"),
        outcome: "rejected-rows",
      }),
    );

    expect(view.verificationLine).toBe("Última verificación con problemas: 22/10 15:17 (ART)");
  });

  test("no reading says there are no readings and hides height and status", () => {
    const view = buildRiverPageView(null, msAfterMorning(HOUR_MS), null);

    expect(view).toEqual({
      kind: "empty",
      emptyMessage: "Todavía no hay lecturas",
      referenceLevelsLine: REFERENCE,
      verificationLine: null,
    });
  });

  test.each([
    ["6,49", "6,49 m", "Normal"],
    ["6,50", "6,50 m", "Alerta"],
    ["6,99", "6,99 m", "Alerta"],
    ["7,00", "7,00 m", "Evacuación"],
  ] as const)("maps %s to %s and %s", (height, heightLabel, statusLabel) => {
    const view = asReading(buildRiverPageView(reading({ height }), msAfterMorning(HOUR_MS), null));

    expect(view.heightLabel).toBe(heightLabel);
    expect(view.statusLabel).toBe(statusLabel);
    expect(view.verificationLine).toBeNull();
  });
});
