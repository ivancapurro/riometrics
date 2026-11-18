import { describe, expect, test } from "vitest";

import { formatHeightBandView, HEIGHT_BAND_COPY_STRINGS } from "./height-band";

describe("formatHeightBandView", () => {
  test.each([
    ["corrientes", 649, "Alto"],
    ["corrientes", 650, "Alerta"],
    ["corrientes", 699, "Alerta"],
    ["corrientes", 700, "Evacuación"],
    ["corrientes", 550, "Alto"],
    ["corrientes", 299, "Bajo"],
    ["paso-de-la-patria", 299, "Normal"],
  ] as const)("maps %s at %s cm to %s", (station, centimeters, label) => {
    const view = formatHeightBandView(station, centimeters, "2026-10-22", false);

    expect(view?.label).toBe(label);
  });

  test("uses each station's own thresholds", () => {
    expect(formatHeightBandView("corrientes", 299, "2026-10-22", false)?.label).toBe("Bajo");
    expect(formatHeightBandView("paso-de-la-patria", 299, "2026-10-22", false)?.label).toBe(
      "Normal",
    );
  });

  test("stale data shows the band name and the measured date, but not the note", () => {
    const view = formatHeightBandView("corrientes", 650, "2026-10-22", true);

    expect(view).toEqual({
      level: "alert",
      label: "Alerta",
      detailLine: "Medido el 22/10",
      sourceLine: "Fuentes: Prefectura e INA (Inst. Nacional del Agua)",
    });
  });

  test("missing station data hides the band entirely", () => {
    expect(formatHeightBandView(null, 777, "2026-10-22", false)).toBeNull();
  });

  test("the user-facing copy keeps the source line and avoids forbidden words", () => {
    expect(HEIGHT_BAND_COPY_STRINGS).toContain(
      "Fuentes: Prefectura e INA (Inst. Nacional del Agua)",
    );
    for (const text of HEIGHT_BAND_COPY_STRINGS) {
      const lower = text.toLowerCase();
      expect(lower).not.toContain("alerta oficial");
      expect(lower).not.toContain("récord");
      expect(lower).not.toContain("máximo histórico");
      expect(lower).not.toContain("umbrales");
    }
  });
});
