// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { cityFactory, requireCity } from "../test/builders";
import { MobileNav } from "./mobile-nav";

const NOW = () => new Date("2026-10-22T18:00:00Z");

afterEach(() => {
  cleanup();
});

test("without a selected day the comparison link reads Hoy contra otros años", () => {
  renderMobileNav(null);

  expect(comparisonLink().textContent).toBe("Hoy contra otros años");
});

test("with a past day selected the comparison link names that day", () => {
  renderMobileNav("2026-10-21");

  expect(comparisonLink().textContent).toBe("El 21/10 contra otros años");
});

test("with today's ART date selected the comparison link still reads Hoy contra otros años", () => {
  renderMobileNav("2026-10-22");

  expect(comparisonLink().textContent).toBe("Hoy contra otros años");
});

test("Secciones offers a specific day before the trend and has no Río arriba link", () => {
  render(
    <MobileNav
      city={requireCity("paso-de-la-patria")}
      day={null}
      hasEnso={false}
      hasSatellite={false}
      hasUpstreamStrip={true}
      now={NOW}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Ir a una sección" }));

  const text = screen.getByTestId("mobile-nav-panel").textContent ?? "";
  expect(text).not.toContain("Río arriba");
  expect(text.indexOf("Altura de un día")).toBeLessThan(text.indexOf("Altura y tendencia"));
});

function renderMobileNav(day: string | null): void {
  render(
    <MobileNav
      city={cityFactory()}
      day={day}
      hasEnso={false}
      hasSatellite={false}
      hasUpstreamStrip={false}
      now={NOW}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Ir a una sección" }));
}

function comparisonLink(): HTMLElement {
  return screen.getByRole("link", { name: /contra otros años/ });
}
