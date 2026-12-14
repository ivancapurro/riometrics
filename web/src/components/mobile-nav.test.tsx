// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { cityFactory } from "../test/builders";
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
