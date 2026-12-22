// @vitest-environment happy-dom

import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test } from "vitest";
import { MS_PER_HOUR, PREFECTURA_SOURCE, PREFECTURA_STALE_AFTER_HOURS } from "../lib/constants";
import type { PastDayPresentation } from "../lib/past-day";
import type { PrefecturaReading } from "../lib/prefectura";
import {
  buildPrefecturaPageView,
  buildRiverPageView,
  loadingPageView,
  unavailablePageView,
} from "../lib/river-page-view";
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
  expect(band.getAttribute("data-band-level")).toBe("alert");
  expect(morning.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(band).getByTestId("river-band-label").textContent).toBe("Alerta");
  expect(within(band).getByTestId("river-band-note").textContent).toBe(
    "Río en nivel de alerta. Atención en la costa baja.",
  );
  expect(within(band).getByTestId("river-band-source").textContent).toBe(
    "Fuentes: Prefectura e INA (Inst. Nacional del Agua)",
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
    "Fuentes: Prefectura e INA (Inst. Nacional del Agua)",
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

test("INA primary renders river-source after river-status, keeps morning and INA trend, hides prefectura-trend, and shows prefectura-line", () => {
  // Arrange
  const view = requireReading(
    buildRiverPageView(
      pageInput({
        reading: reading({
          height: "6,45",
          calendarDate: "2026-11-28",
          observedAtUtc: "2026-11-28T11:00:00.000Z",
        }),
        trendBase: reading({ height: "6,35", calendarDate: "2026-11-27" }),
        now: new Date("2026-11-28T14:00:00.000Z"),
      }),
    ),
  );

  // Act
  render(statusPage(view, null, prefecturaLine()));

  // Assert
  const status = screen.getByTestId("river-status");
  const source = screen.getByTestId("river-source");
  expect(source.textContent).toBe("INA · 28/11 08:00 (ART)");
  expect(status.compareDocumentPosition(source) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(document.querySelector(".river-morning")).not.toBeNull();
  expect(screen.getByTestId("river-trend").textContent).toBe("Subió 10\u00A0cm desde el 27/11");
  expect(screen.queryByTestId("prefectura-trend")).toBeNull();
  expect(screen.getByTestId("prefectura-line").textContent).toBe("Prefectura: sin dato");
});

function prefecturaReading(overrides: Partial<PrefecturaReading> = {}): PrefecturaReading {
  return {
    centimeters: 655,
    observedAt: new Date("2026-11-28T15:00:00.000Z"),
    source: PREFECTURA_SOURCE,
    trend: { variationCm: 11, periodHours: 12 },
    ...overrides,
  };
}

test("Prefectura primary renders height, alert status, source, prefectura trend, INA trend, and hides morning and separate prefectura-line", () => {
  // Arrange
  const view = buildPrefecturaPageView({
    reading: prefecturaReading(),
    city: requireCity("paso-de-la-patria"),
    now: new Date("2026-11-28T16:00:00.000Z"),
    inaTrendLine: "Subió 10\u00A0cm desde el 27/11",
  });

  // Act
  render(statusPage(view, null, prefecturaLine()));

  // Assert
  expect(screen.getByTestId("river-height").textContent).toBe("6,55\u00A0m");
  const status = screen.getByTestId("river-status");
  expect(status.textContent).toBe("Sobre nivel de alerta");
  expect(status.getAttribute("data-status")).toBe("alert");
  const source = screen.getByTestId("river-source");
  expect(source.textContent).toBe("Prefectura Naval · 28/11 12:00 (ART)");
  expect(status.compareDocumentPosition(source) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(document.querySelector(".river-morning")).toBeNull();
  expect(screen.queryByTestId("prefectura-line")).toBeNull();
  const prefecturaTrend = screen.getByTestId("prefectura-trend");
  expect(prefecturaTrend.textContent).toBe("Crece 0,11\u00A0m en 12\u00A0h");
  expect(prefecturaTrend.textContent).not.toMatch(/[↑↓↗↘▲▼]/);
  expect(screen.getByTestId("river-trend").textContent).toBe("Subió 10\u00A0cm desde el 27/11");
});

test("Prefectura primary with null trend omits prefectura-trend while rendering height, status, and source", () => {
  // Arrange
  const view = buildPrefecturaPageView({
    reading: prefecturaReading({ trend: null }),
    city: requireCity("paso-de-la-patria"),
    now: new Date("2026-11-28T16:00:00.000Z"),
    inaTrendLine: null,
  });

  // Act
  render(statusPage(view, null, prefecturaLine()));

  // Assert
  expect(screen.getByTestId("river-height").textContent).toBe("6,55\u00A0m");
  expect(screen.getByTestId("river-status").textContent).toBe("Sobre nivel de alerta");
  expect(screen.getByTestId("river-source").textContent).toBe(
    "Prefectura Naval · 28/11 12:00 (ART)",
  );
  expect(screen.queryByTestId("prefectura-trend")).toBeNull();
});

test("Prefectura primary shows stale-warning above height when older than 34 hours and omits it at <= 34 hours", () => {
  // Arrange
  const baseReading = prefecturaReading({ trend: null });
  const observedAt = baseReading.observedAt;
  const staleView = buildPrefecturaPageView({
    reading: baseReading,
    city: requireCity("paso-de-la-patria"),
    now: new Date(observedAt.getTime() + PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR + 1),
    inaTrendLine: null,
  });
  const freshView = buildPrefecturaPageView({
    reading: baseReading,
    city: requireCity("paso-de-la-patria"),
    now: new Date(observedAt.getTime() + PREFECTURA_STALE_AFTER_HOURS * MS_PER_HOUR),
    inaTrendLine: null,
  });

  // Act & Assert
  const { rerender } = render(statusPage(staleView, null));
  const warning = screen.getByTestId("stale-warning");
  const height = screen.getByTestId("river-height");
  expect(warning.textContent).toBe(formatStaleWarning("2026-11-28"));
  expect(warning.compareDocumentPosition(height) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  rerender(statusPage(freshView, null));
  expect(screen.queryByTestId("stale-warning")).toBeNull();
});

test("past-day mode hides river-source, prefectura-trend, and prefectura-line, and Volver a hoy restores them", () => {
  // Arrange
  const view = buildPrefecturaPageView({
    reading: prefecturaReading(),
    city: requireCity("paso-de-la-patria"),
    now: new Date("2026-11-28T16:00:00.000Z"),
    inaTrendLine: null,
  });

  // Act
  const { rerender } = render(statusPage(view, null, prefecturaLine()));
  expect(screen.getByTestId("river-source")).toBeTruthy();
  expect(screen.getByTestId("prefectura-trend")).toBeTruthy();

  rerender(statusPage(view, PAST_DAY, prefecturaLine()));

  // Assert
  expect(screen.queryByTestId("river-source")).toBeNull();
  expect(screen.queryByTestId("prefectura-trend")).toBeNull();
  expect(screen.queryByTestId("prefectura-line")).toBeNull();

  rerender(statusPage(view, null, prefecturaLine()));
  expect(screen.getByTestId("river-source").textContent).toBe(
    "Prefectura Naval · 28/11 12:00 (ART)",
  );
  expect(screen.getByTestId("prefectura-trend").textContent).toBe("Crece 0,11\u00A0m en 12\u00A0h");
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
