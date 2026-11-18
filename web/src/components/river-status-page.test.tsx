// @vitest-environment happy-dom

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test } from "vitest";
import type { PastDayPresentation } from "../lib/past-day";
import { buildRiverPageView, loadingPageView, unavailablePageView } from "../lib/river-page-view";
import { formatStaleWarning } from "../lib/stale-warning";
import type { ReadingPageView, RiverPageView } from "../lib/types";
import { msAfterMorning, pageInput, reading, requireCity } from "../test/builders";
import { RiverStatusPage } from "./river-status-page";

afterEach(() => {
  cleanup();
});

test("renders the height band under the current height for Corrientes", () => {
  render(
    <RiverStatusPage
      view={buildRiverPageView(
        pageInput({
          reading: reading({ height: "6,50", calendarDate: "2026-10-22" }),
          levels: { alertCm: 650, evacuationCm: 700 },
          stationSlug: "corrientes",
        }),
      )}
      onRetry={() => undefined}
    />,
  );

  const band = screen.getByTestId("river-band");
  const morning = document.querySelector(".river-morning");

  expect(screen.getByTestId("river-height").textContent).toContain("6,50");
  expect(morning?.textContent).toContain(
    "Medido el 22/10 por la mañana, hace ~16\u00A0h (dato del INA, se publica cerca del mediodía)",
  );
  expect(morning).not.toBeNull();
  if (morning === null) {
    throw new Error("expected morning line");
  }
  expect(morning.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(band).getByTestId("river-band-label").textContent).toBe("Alerta");
  expect(within(band).getByTestId("river-band-note").textContent).toBe(
    "Río en nivel de alerta. Atención en la costa baja.",
  );
  expect(within(band).getByTestId("river-band-source").textContent).toBe(
    "Umbrales: Prefectura e INA (Inst. Nacional del Agua)",
  );
  expect(screen.getByTestId("river-status").textContent).toBe("Sobre nivel de alerta");
});

test("stale band output shows the measured date and hides the note", () => {
  render(
    <RiverStatusPage
      view={buildRiverPageView(
        pageInput({
          reading: reading({ height: "6,50", calendarDate: "2026-10-22" }),
          now: msAfterMorning(41 * 60 * 60 * 1_000),
          levels: { alertCm: 650, evacuationCm: 700 },
          stationSlug: "corrientes",
        }),
      )}
      onRetry={() => undefined}
    />,
  );

  const band = screen.getByTestId("river-band");

  expect(within(band).getByTestId("river-band-label").textContent).toBe("Alerta");
  expect(within(band).getByTestId("river-band-date").textContent).toBe("Medido el 22/10");
  expect(within(band).queryByTestId("river-band-note")).toBeNull();
  expect(within(band).getByTestId("river-band-source").textContent).toBe(
    "Umbrales: Prefectura e INA (Inst. Nacional del Agua)",
  );
  expect(screen.getByTestId("river-status").textContent).toBe("Sobre nivel de alerta");
});

test("another catalog city does not render a band", () => {
  render(
    <RiverStatusPage
      view={buildRiverPageView(
        pageInput({
          reading: reading({ height: "6,50", calendarDate: "2026-10-22" }),
          levels: requireCity("barranqueras").levels,
        }),
      )}
      onRetry={() => undefined}
    />,
  );

  expect(screen.queryByTestId("river-band")).toBeNull();
});

test("a view without data does not render a band", () => {
  render(
    <RiverStatusPage
      view={buildRiverPageView(
        pageInput({
          reading: null,
          levels: requireCity("barranqueras").levels,
        }),
      )}
      onRetry={() => undefined}
    />,
  );

  expect(screen.queryByTestId("river-band")).toBeNull();
});

const PAST_DAY: PastDayPresentation = {
  day: "2026-11-03",
  headline: "4,00 m",
  comparisonLine: null,
};
const PAST_DAY_DATE_LINE = "martes 03/11/2026 lectura de la mañana";

test("a past day hides today's stale warning and Volver a hoy restores it", () => {
  const view = staleReading();
  const { rerender } = render(statusPage(view, null));
  const warning = screen.getByTestId("stale-warning").textContent;

  expect(warning).toBe(formatStaleWarning("2026-10-22"));

  rerender(statusPage(view, PAST_DAY));

  expect(screen.queryByTestId("stale-warning")).toBeNull();
  expect(screen.getByTestId("river-height").textContent).toBe(PAST_DAY.headline);

  rerender(statusPage(view, null));

  expect(screen.getByTestId("stale-warning").textContent).toBe(warning);
  expect(screen.getByTestId("river-height").textContent).toContain("6,50");
});

test("a past day hides the Prefectura line and Volver a hoy brings it back", () => {
  const view = freshReading();
  const { rerender } = render(statusPage(view, null, prefecturaLine()));

  expect(screen.getByTestId("prefectura-line").textContent).toBe("Prefectura: sin dato");

  rerender(statusPage(view, PAST_DAY, prefecturaLine()));

  expect(screen.queryByTestId("prefectura-line")).toBeNull();

  rerender(statusPage(view, null, prefecturaLine()));

  expect(screen.getByTestId("prefectura-line").textContent).toBe("Prefectura: sin dato");
});

test("an empty or unavailable live view still shows the selected past day", () => {
  const empty = buildRiverPageView(
    pageInput({
      reading: null,
      levels: requireCity("barranqueras").levels,
    }),
  );
  const { rerender } = render(statusPage(empty, PAST_DAY));

  expect(screen.getByTestId("river-height").textContent).toBe(PAST_DAY.headline);
  expect(screen.getByTestId("past-day-date-line").textContent).toBe(PAST_DAY_DATE_LINE);
  expect(screen.queryByTestId("empty-readings")).toBeNull();

  rerender(statusPage(unavailablePageView(), PAST_DAY));

  expect(screen.getByTestId("river-height").textContent).toBe(PAST_DAY.headline);
  expect(screen.queryByTestId("ina-unavailable")).toBeNull();
});

test("a live reload keeps the past-day headline instead of the loading message", () => {
  const view = freshReading();
  const { rerender } = render(statusPage(view, PAST_DAY));

  expect(screen.getByTestId("river-height").textContent).toBe(PAST_DAY.headline);

  rerender(statusPage(loadingPageView(), PAST_DAY));

  expect(screen.queryByTestId("river-loading")).toBeNull();
  expect(screen.getByTestId("river-height").textContent).toBe(PAST_DAY.headline);
  expect(screen.getByTestId("past-day-date-line").textContent).toBe(PAST_DAY_DATE_LINE);

  rerender(statusPage(loadingPageView(), null));

  expect(screen.getByTestId("river-loading")).not.toBeNull();
  expect(screen.queryByTestId("past-day-date-line")).toBeNull();
});

test("a past day shows the status chip, date heading, Volver a hoy button, aria-current and polite announcement", () => {
  const view = freshReading();
  const { rerender } = render(statusPage(view, null));
  const section = document.getElementById("lectura-actual");
  if (section === null) {
    throw new Error("expected lectura-actual section");
  }

  expect(section.getAttribute("aria-current")).toBeNull();
  expect(screen.queryByTestId("past-day-chip")).toBeNull();
  expect(screen.queryByTestId("past-day-return")).toBeNull();
  expect(screen.getByTestId("past-day-live").getAttribute("aria-live")).toBe("polite");
  expect(screen.getByTestId("past-day-live").textContent).toBe("");

  rerender(statusPage(view, PAST_DAY));

  expect(section.getAttribute("aria-current")).toBe("date");
  const chip = screen.getByTestId("past-day-chip");
  const returnButton = screen.getByTestId("past-day-return");
  const heading = screen.getByTestId("past-day-heading");
  const height = screen.getByTestId("river-height");

  expect(chip.textContent).toBe("Viendo un día pasado · 03/11/2026");
  expect(heading.textContent).toBe("martes 03/11/2026");
  expect(screen.getByTestId("past-day-morning-note").textContent).toBe("lectura de la mañana");
  expect(screen.getByTestId("past-day-live").textContent).toBe("Viendo el martes 03/11/2026");
  expect(chip.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(
    returnButton.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(heading.compareDocumentPosition(height) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  rerender(statusPage(view, null));

  expect(section.getAttribute("aria-current")).toBeNull();
  expect(screen.queryByTestId("past-day-chip")).toBeNull();
  expect(screen.queryByTestId("past-day-return")).toBeNull();
  expect(screen.getByTestId("past-day-live").textContent).toBe("");
});

test("separates past-day heading and morning note with a space in the DOM", () => {
  render(
    statusPage(freshReading(), {
      day: "2026-11-11",
      headline: "4,00 m",
      comparisonLine: null,
    }),
  );

  expect(screen.getByTestId("past-day-date-line").textContent).toBe(
    "miércoles 11/11/2026 lectura de la mañana",
  );
});

function statusPage(view: RiverPageView, past: PastDayPresentation | null, children?: ReactNode) {
  return (
    <RiverStatusPage
      view={view}
      onRetry={() => undefined}
      past={past}
      onReturnToday={() => undefined}
    >
      {children}
    </RiverStatusPage>
  );
}

function prefecturaLine() {
  return <p data-testid="prefectura-line">Prefectura: sin dato</p>;
}

function freshReading(): ReadingPageView {
  return requireReading(
    buildRiverPageView(
      pageInput({
        reading: reading({ height: "6,50", calendarDate: "2026-11-09" }),
        levels: { alertCm: 650, evacuationCm: 700 },
        stationSlug: "paso-de-la-patria",
      }),
    ),
  );
}

function staleReading(): ReadingPageView {
  return requireReading(
    buildRiverPageView(
      pageInput({
        reading: reading({ height: "6,50", calendarDate: "2026-10-22" }),
        now: msAfterMorning(41 * 60 * 60 * 1_000),
        levels: { alertCm: 650, evacuationCm: 700 },
        stationSlug: "corrientes",
      }),
    ),
  );
}

function requireReading(view: RiverPageView): ReadingPageView {
  if (view.kind !== "reading") {
    throw new Error("expected a reading");
  }
  return view;
}
