import { describe, expect, test } from "vitest";

import { msAfterMorning, pageInput, reading } from "../test/builders";
import { MS_PER_HOUR, STALE_READING_AFTER_HOURS } from "./constants";
import { buildRiverPageView, unavailablePageView } from "./river-page-view";
import { shareMessage, whatsAppShareUrl } from "./share-whatsapp";
import type { RiverContentView } from "./types";

const WHATSAPP_PREFIX = "https://wa.me/?text=";
const NOON_ART_ON_1_NOVEMBER = new Date("2026-11-01T12:00:00-03:00");

function readingFromAppView(now: Date): RiverContentView {
  return buildRiverPageView(pageInput({ now, verification: null }));
}

function noReadingView(): RiverContentView {
  return buildRiverPageView(pageInput({ reading: null, verification: null }));
}

describe("shareMessage", () => {
  test("a fresh reading shares height, status, reading date and source", () => {
    const view = buildRiverPageView(
      pageInput({
        reading: reading({ height: "7,38", calendarDate: "2026-11-01" }),
        now: NOON_ART_ON_1_NOVEMBER,
        verification: null,
      }),
    );

    expect(shareMessage(view)).toBe(
      "Río Paraná en Paso de la Patria: 7,38 m (Evacuación), lectura del 01/11. Fuente: INA. https://riometrics.vercel.app",
    );
  });

  test("the height uses a plain space between the number and m", () => {
    const message = shareMessage(readingFromAppView(msAfterMorning(MS_PER_HOUR)));

    expect(message).toContain("7,77 m (Evacuación)");
    expect(message).not.toContain("\u00A0");
  });

  test("a reading just past 34 h is marked as dato viejo", () => {
    const now = msAfterMorning(STALE_READING_AFTER_HOURS * MS_PER_HOUR + 1);

    expect(shareMessage(readingFromAppView(now))).toBe(
      "Río Paraná en Paso de la Patria: 7,77 m (Evacuación), lectura del 22/10 (dato viejo). Fuente: INA. https://riometrics.vercel.app",
    );
  });

  test("a reading exactly 34 h old is not marked as dato viejo", () => {
    const now = msAfterMorning(STALE_READING_AFTER_HOURS * MS_PER_HOUR);

    expect(shareMessage(readingFromAppView(now))).not.toContain("(dato viejo)");
  });

  test("without a reading it shares only the text with the link", () => {
    expect(shareMessage(noReadingView())).toBe(
      "Altura del río Paraná en Paso de la Patria: https://riometrics.vercel.app",
    );
  });

  test("the unavailable view shares only the text with the link", () => {
    expect(shareMessage(unavailablePageView())).toBe(
      "Altura del río Paraná en Paso de la Patria: https://riometrics.vercel.app",
    );
  });

  test.each([
    ["empty", noReadingView()],
    ["unavailable", unavailablePageView()],
  ])("the %s view never shows a height, a status or 0 m", (_kind, view) => {
    const message = shareMessage(view);

    expect(message).not.toMatch(/ m \(/);
    expect(message).not.toContain("0 m");
    expect(message).not.toMatch(/Normal|Alerta|Evacuación/);
  });
});

describe("whatsAppShareUrl", () => {
  test("points at wa.me with the message as the text parameter", () => {
    const view = readingFromAppView(msAfterMorning(MS_PER_HOUR));
    const url = whatsAppShareUrl(view);

    expect(url.startsWith(WHATSAPP_PREFIX)).toBe(true);
    expect(new URL(url).searchParams.get("text")).toBe(shareMessage(view));
  });
});
