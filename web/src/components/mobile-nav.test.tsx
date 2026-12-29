// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import type { City } from "../lib/types";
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

test("the sections menu goes from the trend to the past day, with no Río arriba entry", () => {
  renderMobileNav(null, requireCity("paso-de-la-patria"));

  const labels = screen.getAllByRole("link").map((link) => link.textContent);
  expect(labels.indexOf("Altura de un día")).toBe(labels.indexOf("Altura y tendencia") + 1);
  expect(labels.some((label) => label?.startsWith("Río arriba"))).toBe(false);
});

test("another city with annual peaks has both links, and a city without them has none", () => {
  renderMobileNav(null, requireCity("concordia"));
  expect(comparisonLink().textContent).toBe("Hoy contra otros años");
  expect(screen.getByRole("link", { name: /^Picos anuales del INA/ })).toBeTruthy();
  cleanup();

  renderMobileNav(null, cityFactory({ slug: "ciudad-sin-picos" }));
  expect(screen.queryByRole("link", { name: /contra otros años/ })).toBeNull();
  expect(screen.queryByRole("link", { name: /^Picos anuales/ })).toBeNull();
});

function renderMobileNav(day: string | null, city: City = cityFactory()): void {
  render(
    <MobileNav
      city={city}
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
