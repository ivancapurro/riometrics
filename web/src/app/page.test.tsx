import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import { MS_PER_HOUR, PAGE_TITLE } from "../lib/constants";
import { buildRiverPageView, loadingPageView, unavailablePageView } from "../lib/river-page-view";
import { msAfterMorning, pageInput, reading } from "../test/builders";
import RootLayout, { metadata, viewport } from "./layout";
import HomePage from "./page";

const STALE = "Dato viejo: el INA no publicó la lectura de hoy. La altura real puede ser otra.";

function indexOfText(html: string, text: string): number {
  const index = html.indexOf(text);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

function visibleText(html: string): string {
  return html.replace(/<[^>]+>/g, " ");
}

test("the viewport uses the device width at scale 1", () => {
  expect(viewport).toMatchObject({ width: "device-width", initialScale: 1 });
});

test("the layout clips horizontal overflow for a phone", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("overflow-x: clip");
  expect(css).toContain("overflow-wrap: anywhere");
  expect(css).not.toContain("min-width: 32");
});

test("the live page starts in Spanish without sample data or a height", () => {
  const html = renderToStaticMarkup(
    <RootLayout>
      <HomePage />
    </RootLayout>,
  );

  expect(html).toContain('lang="es"');
  expect(html).toContain(PAGE_TITLE);
  expect(html).toContain("Cargando la lectura del INA");
  expect(html).not.toContain("Datos de ejemplo");
  expect(html).not.toContain("7,77 m");
  expect(html).not.toContain("Última verificación");
  expect(html).not.toContain("Dato viejo");
  expect(html).not.toContain("dangerouslySetInnerHTML");
});

function noop(): void {}

test("the title is visible above the reading and is the document title", () => {
  const view = buildRiverPageView(
    pageInput({
      previousDay: reading({ height: "7,65", calendarDate: "2026-10-21" }),
      verification: null,
    }),
  );
  const html = renderToStaticMarkup(
    <>
      <HomePage />
      <RiverStatusPage view={view} onRetry={noop} />
    </>,
  );
  const title = indexOfText(html, PAGE_TITLE);
  const height = indexOfText(html, "7,77 m");

  expect(html).toContain(`<h1 class="river-title">${PAGE_TITLE}</h1>`);
  expect(html).not.toContain("sr-only");
  expect(title).toBeLessThan(height);
  expect(metadata.title).toBe(PAGE_TITLE);
});

test("loading shows no numbers", () => {
  const html = renderToStaticMarkup(<RiverStatusPage view={loadingPageView()} onRetry={noop} />);

  expect(html).toContain("Cargando la lectura del INA");
  expect(visibleText(html)).not.toMatch(/\d/);
  expect(html).not.toContain("Reintentar");
});

test("INA no responde shows no numbers and a retry button", () => {
  const html = renderToStaticMarkup(
    <RiverStatusPage view={unavailablePageView()} onRetry={noop} />,
  );

  expect(html).toContain("INA no responde");
  expect(html).toContain("Reintentar");
  expect(html).toContain('type="button"');
  expect(visibleText(html)).not.toMatch(/\d/);
  expect(html).not.toContain("0,00 m");
  expect(html).not.toContain("Normal");
  expect(html).not.toContain("Alerta");
  expect(html).not.toContain("Evacuación");
  expect(html).not.toContain('data-testid="river-height"');
});

test("sin dato has its own text and never shows 0 m", () => {
  const view = buildRiverPageView(
    pageInput({ reading: null, now: msAfterMorning(MS_PER_HOUR), verification: null }),
  );
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);

  expect(html).toContain("el INA no tiene lecturas recientes");
  expect(html).not.toContain("0,00 m");
  expect(html).not.toContain('data-testid="river-height"');
  expect(html).not.toContain('data-testid="river-status"');
  expect(html).not.toContain("Reintentar");
  expect(html).toContain("Alerta 6,50 m · Evacuación 7,00 m (fuente: INA)");
});

test("a reading renders height, status, age, and trend as text in that order", () => {
  const view = buildRiverPageView(
    pageInput({
      previousDay: reading({ height: "7,65", calendarDate: "2026-10-21" }),
      verification: null,
    }),
  );
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const positions = [
    indexOfText(html, "7,77 m"),
    indexOfText(html, "Evacuación"),
    indexOfText(html, "Lectura matinal del 22/10 · hace ~16 h"),
    indexOfText(html, "sube 12 cm desde el 21/10"),
    indexOfText(html, "Alerta 6,50 m · Evacuación 7,00 m (fuente: INA)"),
  ];

  expect([...positions].sort((left, right) => left - right)).toEqual(positions);
  expect(html).not.toContain("dangerouslySetInnerHTML");
  expect(html).not.toContain("Última verificación");
  expect(html).not.toContain("Dato viejo");
});

test("a stale reading renders the warning above the height", () => {
  const view = buildRiverPageView(pageInput({ now: msAfterMorning(40 * MS_PER_HOUR) }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const warning = indexOfText(html, STALE);
  const height = indexOfText(html, "7,77 m");

  expect(warning).toBeLessThan(height);
  expect(html).toContain("Evacuación");
});
