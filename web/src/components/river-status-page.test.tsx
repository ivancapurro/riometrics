// @vitest-environment happy-dom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { buildRiverPageView } from "../lib/river-page-view";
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
    "Medido el 22/10 por la mañana, hace ~16\u00A0h (dato del INA (Inst. Nacional del Agua), se publica cerca del mediodía)",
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
