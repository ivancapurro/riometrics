import { describe, expect, test } from "vitest";
import { artCalendarDate } from "../ina/art-time.js";
import type { DailyReading } from "../ina/types.js";
import {
  CHANNEL_DESCRIPTION,
  TELEGRAM_GLYPH_WIDTH_PX,
  TELEGRAM_VIEWPORT_PX,
  TREND_SUSTAINED_READINGS,
} from "./constants.js";
import { decideAlerts, decideDiscrepancy } from "./decide-alerts.js";
import type { TelegramAlertState } from "./types.js";

const YESTERDAY = "2026-10-27";
const TODAY = "2026-10-28";
const DAY_BEFORE = "2026-10-26";
const FOOTER =
  "Fuente: INA. No es una alerta oficial: seguí a Defensa Civil y al Municipio. https://riometrics.vercel.app";

function centimeters(meters: string): number {
  const [whole, fraction = "00"] = meters.split(",");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

function reading(calendarDate: string, meters: string): DailyReading {
  return { calendarDate, centimeters: centimeters(meters) };
}

function stateOn(
  calendarDate: string,
  meters: string,
  extra: Partial<TelegramAlertState> = {},
): TelegramAlertState {
  const latestReading = reading(calendarDate, meters);
  return {
    version: 1,
    latestReading,
    establishedTrend: null,
    pendingTrend: null,
    lastNotice: {
      kind: "state",
      calendarDate,
      centimeters: latestReading.centimeters,
    },
    delivered: null,
    ...extra,
  };
}

function expectPhoneLine(message: string, height: string, state: string): void {
  const first = message.split("\n")[0] ?? "";
  expect(first).toContain(height);
  expect(first).toContain(state);
  expect(first.length * TELEGRAM_GLYPH_WIDTH_PX).toBeLessThanOrEqual(TELEGRAM_VIEWPORT_PX);
  expect(message.endsWith(FOOTER)).toBe(true);
}

describe("decideAlerts", () => {
  test("enters alert when the reading moves from 6,49 m to 6,50 m", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,49"),
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,50")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain(
      "Río Paraná en Paso de la Patria: 6,50 m el 28/10. Entró en ALERTA (6,50 m). Sube 1 cm desde el 27/10.",
    );
    expectPhoneLine(result.messages[0] ?? "", "6,50 m", "Alerta");
  });

  test("pins the approved alert sentence for a 4 cm rise", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,46"),
      readings: [reading(YESTERDAY, "6,46"), reading(TODAY, "6,50")],
      today: TODAY,
    });

    expect(result.messages[0]).toContain(
      "Río Paraná en Paso de la Patria: 6,50 m el 28/10. Entró en ALERTA (6,50 m). Sube 4 cm desde el 27/10.",
    );
  });

  test("enters evacuation when the reading moves from 6,99 m to 7,00 m", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,99"),
      readings: [reading(YESTERDAY, "6,99"), reading(TODAY, "7,00")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain(
      "Río Paraná en Paso de la Patria: 7,00 m el 28/10. Entró en EVACUACIÓN (7,00 m). Sube 1 cm desde el 27/10.",
    );
    expectPhoneLine(result.messages[0] ?? "", "7,00 m", "Evacuación");
  });

  test("announces the exit from evacuation into alert and from alert into normal", () => {
    const leftEvacuation = decideAlerts({
      previous: stateOn(YESTERDAY, "7,00"),
      readings: [reading(YESTERDAY, "7,00"), reading(TODAY, "6,99")],
      today: TODAY,
    });
    const leftAlert = decideAlerts({
      previous: stateOn(YESTERDAY, "6,50"),
      readings: [reading(YESTERDAY, "6,50"), reading(TODAY, "6,49")],
      today: TODAY,
    });

    expect(leftEvacuation.messages).toHaveLength(1);
    expect(leftEvacuation.messages[0]).toContain(
      "Río Paraná en Paso de la Patria: 6,99 m el 28/10. Salió de evacuación, sigue en alerta.",
    );
    expect(leftAlert.messages).toHaveLength(1);
    expect(leftAlert.messages[0]).toContain(
      "Río Paraná en Paso de la Patria: 6,49 m el 28/10. Salió de alerta, nivel normal.",
    );
    expectPhoneLine(leftEvacuation.messages[0] ?? "", "6,99 m", "Alerta");
    expectPhoneLine(leftAlert.messages[0] ?? "", "6,49 m", "nivel normal");
  });

  test("sends one normal-level message when the river drops from evacuation to normal", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "7,10"),
      readings: [reading(YESTERDAY, "7,10"), reading(TODAY, "6,40")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain(
      "Río Paraná en Paso de la Patria: 6,40 m el 28/10. Salió de evacuación, nivel normal.",
    );
    expectPhoneLine(result.messages[0] ?? "", "6,40 m", "nivel normal");
  });

  test("sends one evacuation message when the river jumps from 6,40 m to 7,10 m", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,40"),
      readings: [reading(YESTERDAY, "6,40"), reading(TODAY, "7,10")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("Entró en EVACUACIÓN (7,00 m)");
    expect(result.messages[0]).not.toContain("Entró en ALERTA");
  });

  test("does not send again when the same reading is seen twice", () => {
    const first = decideAlerts({
      previous: stateOn(YESTERDAY, "6,49"),
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,50")],
      today: TODAY,
    });
    const second = decideAlerts({
      previous: first.next,
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,50")],
      today: TODAY,
    });

    expect(first.messages).toHaveLength(1);
    expect(second.messages).toEqual([]);
    expect(second.changed).toBe(false);
  });

  test("sends the current state on the first run and does not call it a crossing", () => {
    const result = decideAlerts({
      previous: null,
      readings: [reading(TODAY, "7,74")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("Estado actual: 7,74 m el 28/10, Evacuación.");
    expect(result.messages[0]).not.toContain("Entró en");
    expectPhoneLine(result.messages[0] ?? "", "7,74 m", "Evacuación");
  });

  test("marks a late reading with Atrasado and the real date", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,49"),
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,50")],
      today: "2026-10-29",
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("Atrasado: la lectura es del 28/10.");
    expect(result.messages[0]).toContain("el 28/10");
    expect(result.messages[0]).not.toContain("el 29/10");
  });

  test("does not announce a crossing when INA has not published a new reading", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,49"),
      readings: [reading(YESTERDAY, "6,49")],
      today: TODAY,
    });

    expect(result.messages).toEqual([]);
    expect(result.changed).toBe(false);
  });

  test("sends the approved correction when a notified crossing no longer holds", () => {
    const notified = stateOn(TODAY, "6,50", {
      lastNotice: { kind: "entry-alert", calendarDate: TODAY, centimeters: centimeters("6,50") },
    });
    const corrected = decideAlerts({
      previous: notified,
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,40")],
      today: TODAY,
    });
    const again = decideAlerts({
      previous: corrected.next,
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,40")],
      today: TODAY,
    });

    expect(corrected.messages).toHaveLength(1);
    expect(corrected.messages[0]).toContain(
      "Corrección: el INA corrigió la lectura del 28/10 a 6,40 m. El aviso anterior ya no vale.",
    );
    expect(corrected.messages[0]).not.toContain("Entró en");
    expectPhoneLine(corrected.messages[0] ?? "", "6,40 m", "nivel normal");
    expect(again.messages).toEqual([]);
  });

  test("announces an entry when a revised prior day crosses and today stays on that side", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,40"),
      readings: [reading(DAY_BEFORE, "6,30"), reading(YESTERDAY, "6,60"), reading(TODAY, "6,70")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("Entró en ALERTA (6,50 m)");
  });

  test("does not add an exit when a correction already voids the prior alert", () => {
    const notified = stateOn(YESTERDAY, "6,50", {
      lastNotice: {
        kind: "entry-alert",
        calendarDate: YESTERDAY,
        centimeters: centimeters("6,50"),
      },
    });

    const result = decideAlerts({
      previous: notified,
      readings: [reading(DAY_BEFORE, "6,40"), reading(YESTERDAY, "6,40"), reading(TODAY, "6,40")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("El aviso anterior ya no vale.");
    expect(result.messages[0]).not.toContain("Salió de alerta");
  });

  test("keeps the alert header and notice when an old crossing day is revised below threshold", () => {
    const readings = [
      reading(DAY_BEFORE, "6,40"),
      reading(YESTERDAY, "6,60"),
      reading(TODAY, "6,70"),
    ];
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,60", {
        lastNotice: {
          kind: "entry-alert",
          calendarDate: DAY_BEFORE,
          centimeters: centimeters("6,50"),
        },
      }),
      readings,
      today: TODAY,
    });
    const again = decideAlerts({ previous: result.next, readings, today: TODAY });
    const message = result.messages[0] ?? "";

    expect(result.messages).toHaveLength(1);
    expect(message).toContain(
      "Corrección: el INA corrigió la lectura del 26/10 a 6,40 m. Sigue en ALERTA (6,70 m).",
    );
    expect(message).not.toContain("ya no vale");
    expectPhoneLine(message, "6,70 m", "Alerta");
    expect(message.split("\n")[0]).not.toContain("nivel normal");
    expect(result.next?.lastNotice).toEqual({
      kind: "entry-alert",
      calendarDate: DAY_BEFORE,
      centimeters: centimeters("6,40"),
    });
    expect(again.messages).toEqual([]);
  });

  test("keeps the evacuation header and notice when an old crossing day is revised below threshold", () => {
    const readings = [
      reading(DAY_BEFORE, "6,90"),
      reading(YESTERDAY, "7,20"),
      reading(TODAY, "7,30"),
    ];
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "7,20", {
        lastNotice: {
          kind: "entry-evacuation",
          calendarDate: DAY_BEFORE,
          centimeters: centimeters("7,00"),
        },
      }),
      readings,
      today: TODAY,
    });
    const again = decideAlerts({ previous: result.next, readings, today: TODAY });
    const message = result.messages[0] ?? "";

    expect(result.messages).toHaveLength(1);
    expect(message).toContain(
      "Corrección: el INA corrigió la lectura del 26/10 a 6,90 m. Sigue en EVACUACIÓN (7,30 m).",
    );
    expect(message).not.toContain("ya no vale");
    expectPhoneLine(message, "7,30 m", "Evacuación");
    expect(message.split("\n")[0]).not.toContain("nivel normal");
    expect(result.next?.lastNotice).toEqual({
      kind: "entry-evacuation",
      calendarDate: DAY_BEFORE,
      centimeters: centimeters("6,90"),
    });
    expect(again.messages).toEqual([]);
  });

  test("keeps the alert header and notice on a same-day run when an old crossing day is revised below threshold", () => {
    const result = decideAlerts({
      previous: stateOn(TODAY, "6,60", {
        lastNotice: {
          kind: "entry-alert",
          calendarDate: DAY_BEFORE,
          centimeters: centimeters("6,50"),
        },
      }),
      readings: [reading(DAY_BEFORE, "6,40"), reading(TODAY, "6,60")],
      today: TODAY,
    });
    const message = result.messages[0] ?? "";

    expect(result.messages).toHaveLength(1);
    expect(message).toContain(
      "Corrección: el INA corrigió la lectura del 26/10 a 6,40 m. Sigue en ALERTA (6,60 m).",
    );
    expect(message).not.toContain("ya no vale");
    expectPhoneLine(message, "6,60 m", "Alerta");
    expect(result.next?.lastNotice).toEqual({
      kind: "entry-alert",
      calendarDate: DAY_BEFORE,
      centimeters: centimeters("6,40"),
    });
  });

  test("stays silent when an old notified alert day is revised into evacuation while the latest stays in alert", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,60", {
        lastNotice: {
          kind: "entry-alert",
          calendarDate: DAY_BEFORE,
          centimeters: centimeters("6,50"),
        },
      }),
      readings: [reading(DAY_BEFORE, "7,10"), reading(YESTERDAY, "6,60"), reading(TODAY, "6,70")],
      today: TODAY,
    });

    expect(result.messages).toEqual([]);
  });

  test("posts only the correction when the stored crossing day is revised below threshold and today stays in alert", () => {
    const previous = stateOn(YESTERDAY, "6,50", {
      lastNotice: {
        kind: "entry-alert",
        calendarDate: YESTERDAY,
        centimeters: centimeters("6,50"),
      },
    });
    const readings = [
      reading(DAY_BEFORE, "6,40"),
      reading(YESTERDAY, "6,40"),
      reading(TODAY, "6,70"),
    ];
    const result = decideAlerts({ previous, readings, today: TODAY });
    const again = decideAlerts({ previous: result.next, readings, today: TODAY });
    const msg = result.messages[0] ?? "";

    expect(result.messages).toHaveLength(1);
    expect(msg).toContain(
      "Corrección: el INA corrigió la lectura del 27/10 a 6,40 m. Sigue en ALERTA (6,70 m).",
    );
    expect(msg).not.toContain("Entró");
    expect(msg).not.toContain("ya no vale");
    expectPhoneLine(msg, "6,70 m", "Alerta");
    expect(result.messageKeys).toEqual(["correction"]);
    expect(result.next?.lastNotice).toEqual({
      kind: "entry-alert",
      calendarDate: YESTERDAY,
      centimeters: centimeters("6,40"),
    });
    expect(again.messages).toEqual([]);
  });

  test("keeps Entró en EVACUACIÓN without a contradictory Sigue en when today crosses higher", () => {
    const previous = stateOn(YESTERDAY, "6,50", {
      lastNotice: {
        kind: "entry-alert",
        calendarDate: YESTERDAY,
        centimeters: centimeters("6,50"),
      },
    });
    const readings = [
      reading(DAY_BEFORE, "6,40"),
      reading(YESTERDAY, "6,40"),
      reading(TODAY, "7,30"),
    ];
    const result = decideAlerts({ previous, readings, today: TODAY });
    const again = decideAlerts({ previous: result.next, readings, today: TODAY });
    const correctionMessage = result.messages[0] ?? "";
    const crossingMessage = result.messages[1] ?? "";

    expect(result.messages).toHaveLength(2);
    expect(correctionMessage).toContain(
      "Corrección: el INA corrigió la lectura del 27/10 a 6,40 m.\n",
    );
    expect(correctionMessage).not.toContain("Sigue en");
    expect(correctionMessage).not.toContain("ya no vale");
    expect(crossingMessage).toContain("Entró en EVACUACIÓN (7,00 m)");
    expect(crossingMessage).not.toContain("Sigue en");
    expect(result.messageKeys).toEqual(["correction", "entry-evacuation"]);
    expectPhoneLine(correctionMessage, "7,30 m", "Evacuación");
    expectPhoneLine(crossingMessage, "7,30 m", "Evacuación");
    expect(again.messages).toEqual([]);
  });

  test("announces a same-day revision that crosses into alert", () => {
    const result = decideAlerts({
      previous: stateOn(TODAY, "6,40"),
      readings: [reading(YESTERDAY, "6,30"), reading(TODAY, "6,50")],
      today: TODAY,
    });

    const second = decideAlerts({
      previous: result.next,
      readings: [reading(YESTERDAY, "6,30"), reading(TODAY, "6,50")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("Entró en ALERTA (6,50 m)");
    expect(result.next?.lastNotice?.kind).toBe("entry-alert");
    expect(second.messages).toEqual([]);
  });

  test("does not repeat an entry when a same-day revision stays in alert", () => {
    const result = decideAlerts({
      previous: stateOn(TODAY, "6,50", {
        lastNotice: {
          kind: "entry-alert",
          calendarDate: TODAY,
          centimeters: centimeters("6,50"),
        },
      }),
      readings: [reading(YESTERDAY, "6,40"), reading(TODAY, "6,60")],
      today: TODAY,
    });

    expect(result.messages).toEqual([]);
    expect(result.next?.lastNotice).toEqual({
      kind: "entry-alert",
      calendarDate: TODAY,
      centimeters: centimeters("6,60"),
    });
  });

  test("pins a flat trend as estable", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,40", {
        establishedTrend: "rise",
        pendingTrend: { direction: "level", count: 1 },
      }),
      readings: [reading(YESTERDAY, "6,40"), reading(TODAY, "6,40")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain(
      "Cambió la tendencia: ahora estable (sin cambios desde el 27/10).",
    );
  });

  test("raises alert to evacuation without a correction", () => {
    const result = decideAlerts({
      previous: stateOn(TODAY, "6,55", {
        lastNotice: {
          kind: "entry-alert",
          calendarDate: TODAY,
          centimeters: centimeters("6,55"),
        },
      }),
      readings: [reading(YESTERDAY, "6,40"), reading(TODAY, "7,05")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("Entró en EVACUACIÓN (7,00 m)");
    expect(result.messages[0]).not.toContain("Corrección");
    expect(result.messages[0]).not.toContain("ya no vale");
  });

  test("corrects a same-day crossing and announces the next one", () => {
    const crossed = decideAlerts({
      previous: stateOn(TODAY, "6,40"),
      readings: [reading(YESTERDAY, "6,30"), reading(TODAY, "6,50")],
      today: TODAY,
    });
    const corrected = decideAlerts({
      previous: crossed.next,
      readings: [reading(YESTERDAY, "6,30"), reading(TODAY, "6,40")],
      today: TODAY,
    });
    const crossedAgain = decideAlerts({
      previous: corrected.next,
      readings: [reading(YESTERDAY, "6,30"), reading(TODAY, "6,55")],
      today: TODAY,
    });

    expect(crossed.messages[0]).toContain("Entró en ALERTA (6,50 m)");
    expect(corrected.messages).toHaveLength(1);
    expect(corrected.messages[0]).toContain("El aviso anterior ya no vale.");
    expect(corrected.messages[0]).not.toContain("Entró en ALERTA");
    expect(crossedAgain.messages).toHaveLength(1);
    expect(crossedAgain.messages[0]).toContain("Entró en ALERTA (6,50 m)");
  });

  test("sends one message when a reading crosses a level and confirms the trend", () => {
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,50", {
        establishedTrend: "rise",
        pendingTrend: { direction: "fall", count: 1 },
      }),
      readings: [reading(YESTERDAY, "6,50"), reading(TODAY, "6,40")],
      today: TODAY,
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toContain("Salió de alerta, nivel normal.");
    expect(result.messages[0]).toContain("Baja 10 cm desde el 27/10.");
    expect(result.messages[0]).not.toContain("Cambió la tendencia");
  });

  test("does not announce a trend change when the base is older than 7 days", () => {
    const result = decideAlerts({
      previous: stateOn("2026-10-20", "6,00", {
        establishedTrend: "fall",
        pendingTrend: { direction: "rise", count: 1 },
      }),
      readings: [reading("2026-10-20", "6,00"), reading(TODAY, "6,10")],
      today: TODAY,
    });

    expect(result.messages).toEqual([]);
    expect(result.next?.pendingTrend).toBeNull();
  });

  test("waits until a new direction has held for 2 readings", () => {
    expect(TREND_SUSTAINED_READINGS).toBe(2);
    const firstFall = decideAlerts({
      previous: stateOn(DAY_BEFORE, "6,46", { establishedTrend: "rise" }),
      readings: [reading(DAY_BEFORE, "6,46"), reading(YESTERDAY, "6,43")],
      today: YESTERDAY,
    });
    const secondFall = decideAlerts({
      previous: firstFall.next,
      readings: [reading(YESTERDAY, "6,43"), reading(TODAY, "6,40")],
      today: TODAY,
    });

    expect(firstFall.messages).toEqual([]);
    expect(firstFall.next?.pendingTrend).toEqual({ direction: "fall", count: 1 });
    expect(secondFall.messages).toHaveLength(1);
    expect(secondFall.messages[0]).toContain(
      "Río Paraná en Paso de la Patria: 6,40 m el 28/10. Cambió la tendencia: ahora baja (Baja 3 cm desde el 27/10).",
    );
  });

  test("notifies every later crossing of the same threshold", () => {
    const entered = decideAlerts({
      previous: stateOn(DAY_BEFORE, "6,40"),
      readings: [reading(DAY_BEFORE, "6,40"), reading(YESTERDAY, "6,50")],
      today: YESTERDAY,
    });
    const left = decideAlerts({
      previous: entered.next,
      readings: [reading(YESTERDAY, "6,50"), reading(TODAY, "6,49")],
      today: TODAY,
    });
    const enteredAgain = decideAlerts({
      previous: left.next,
      readings: [reading(TODAY, "6,49"), reading("2026-10-29", "6,50")],
      today: "2026-10-29",
    });

    expect(entered.messages[0]).toContain("Entró en ALERTA (6,50 m)");
    expect(left.messages[0]).toContain("Salió de alerta, nivel normal.");
    expect(enteredAgain.messages[0]).toContain("Entró en ALERTA (6,50 m)");
  });

  test("still notifies at 02:00 ART", () => {
    const today = artCalendarDate(new Date("2026-10-28T05:00:00.000Z"));
    const result = decideAlerts({
      previous: stateOn(YESTERDAY, "6,49"),
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,50")],
      today,
    });

    expect(today).toBe(TODAY);
    expect(result.messages).toHaveLength(1);
  });

  test("announces a same-day revision that crosses into evacuation exactly once", () => {
    const first = decideAlerts({
      previous: stateOn(TODAY, "6,80"),
      readings: [reading(YESTERDAY, "6,70"), reading(TODAY, "7,00")],
      today: TODAY,
    });
    const second = decideAlerts({
      previous: first.next,
      readings: [reading(YESTERDAY, "6,70"), reading(TODAY, "7,00")],
      today: TODAY,
    });

    expect(first.messages).toHaveLength(1);
    expect(first.messages[0]).toContain("Entró en EVACUACIÓN (7,00 m)");
    expect(first.next?.lastNotice?.kind).toBe("entry-evacuation");
    expect(second.messages).toEqual([]);
  });

  test("returns no messages and no state change when readings are empty", () => {
    const previous = stateOn(YESTERDAY, "6,49");

    const fromNull = decideAlerts({ previous: null, readings: [], today: TODAY });
    const fromPrevious = decideAlerts({ previous, readings: [], today: TODAY });

    expect(fromNull.messages).toEqual([]);
    expect(fromNull.next).toBeNull();
    expect(fromNull.changed).toBe(false);
    expect(fromPrevious.messages).toEqual([]);
    expect(fromPrevious.next).toBe(previous);
    expect(fromPrevious.changed).toBe(false);
  });

  test("pins the approved channel description", () => {
    expect(CHANNEL_DESCRIPTION).toBe(
      "Avisos automáticos de la altura del río Paraná en Paso de la Patria con datos del INA. No es una alerta oficial.",
    );
  });
});

describe("decideDiscrepancy", () => {
  const EXPECTED_PRIVATE_MESSAGE =
    "riometrics, control interno: el 28/10 el INA dice 7,74 m y Prefectura 7,71 m (diferencia 3 cm). Revisá antes de confiar en el aviso público.";

  test("returns private message when INA and Prefectura differ by more than 2 cm on the same ART date", () => {
    // Arrange
    const readings = [reading(YESTERDAY, "7,70"), reading(TODAY, "7,74")];
    const prefecturaReading = reading(TODAY, "7,71");

    // Act
    const decision = decideDiscrepancy({ readings, prefecturaReading });

    // Assert
    expect(decision).toEqual({
      calendarDate: TODAY,
      message: EXPECTED_PRIVATE_MESSAGE,
    });
  });

  test("returns null when the integer centimeter difference is at most 2 cm", () => {
    // Arrange
    const readings = [reading(TODAY, "7,74")];

    // Act & Assert
    expect(decideDiscrepancy({ readings, prefecturaReading: reading(TODAY, "7,72") })).toBeNull();
    expect(decideDiscrepancy({ readings, prefecturaReading: reading(TODAY, "7,74") })).toBeNull();
    expect(decideDiscrepancy({ readings, prefecturaReading: reading(TODAY, "7,76") })).toBeNull();
  });

  test("returns null when ART calendar dates differ", () => {
    // Arrange
    const readings = [reading(TODAY, "7,74")];
    const prefecturaReading = reading(YESTERDAY, "7,71");

    // Act
    const decision = decideDiscrepancy({ readings, prefecturaReading });

    // Assert
    expect(decision).toBeNull();
  });

  test("returns null when INA or Prefectura reading is missing", () => {
    // Arrange
    const readings = [reading(TODAY, "7,74")];
    const prefecturaReading = reading(TODAY, "7,71");

    // Act & Assert
    expect(decideDiscrepancy({ readings: [], prefecturaReading })).toBeNull();
    expect(decideDiscrepancy({ readings, prefecturaReading: null })).toBeNull();
  });

  test("suppresses repeat alert on the same notified date and notifies again on a new date", () => {
    // Arrange
    const readingsToday = [reading(TODAY, "7,74")];
    const nextDay = "2026-10-29";
    const readingsNextDay = [reading(TODAY, "7,74"), reading(nextDay, "7,75")];

    // Act
    const sameDate = decideDiscrepancy({
      readings: readingsToday,
      prefecturaReading: reading(TODAY, "7,71"),
      notifiedDate: TODAY,
    });
    const newDate = decideDiscrepancy({
      readings: readingsNextDay,
      prefecturaReading: reading(nextDay, "7,72"),
      notifiedDate: TODAY,
    });

    // Assert
    expect(sameDate).toBeNull();
    expect(newDate?.calendarDate).toBe(nextDay);
    expect(newDate?.message).toContain("el 29/10");
    expect(newDate?.message).toContain("diferencia 3 cm");
  });

  test("preserves discrepancyDate across newDay, sameDay, correctionOnly, and checkpoint transitions", () => {
    // Arrange
    const priorWithDiscrepancy = stateOn(YESTERDAY, "6,50", {
      lastNotice: {
        kind: "entry-alert",
        calendarDate: YESTERDAY,
        centimeters: centimeters("6,50"),
      },
      discrepancyDate: YESTERDAY,
    });

    // Act
    const newDayDecision = decideAlerts({
      previous: priorWithDiscrepancy,
      readings: [reading(DAY_BEFORE, "6,40"), reading(YESTERDAY, "6,40"), reading(TODAY, "7,30")],
      today: TODAY,
    });
    const sameDayDecision = decideAlerts({
      previous: stateOn(TODAY, "6,40", { discrepancyDate: TODAY }),
      readings: [reading(YESTERDAY, "6,30"), reading(TODAY, "6,50")],
      today: TODAY,
    });
    const correctionOnlyDecision = decideAlerts({
      previous: priorWithDiscrepancy,
      readings: [reading(DAY_BEFORE, "6,40")],
      today: TODAY,
    });
    const withoutDiscrepancy = decideAlerts({
      previous: stateOn(YESTERDAY, "6,49"),
      readings: [reading(YESTERDAY, "6,49"), reading(TODAY, "6,50")],
      today: TODAY,
    });

    // Assert
    expect(newDayDecision.next?.discrepancyDate).toBe(YESTERDAY);
    expect(newDayDecision.messageCheckpoints[0]?.discrepancyDate).toBe(YESTERDAY);
    expect(sameDayDecision.next?.discrepancyDate).toBe(TODAY);
    expect(correctionOnlyDecision.next?.discrepancyDate).toBe(YESTERDAY);
    expect(withoutDiscrepancy.next).not.toHaveProperty("discrepancyDate");
  });
});
