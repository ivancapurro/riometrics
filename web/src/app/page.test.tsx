import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import { buildRiverPageView } from "../lib/river-page-view";
import { msAfterMorning, reading, succeededVerification } from "../test/builders";
import RootLayout, { viewport } from "./layout";
import HomePage from "./page";

const HOUR_MS = 3_600_000;
const STALE = "Dato viejo: el INA no publicó la lectura de hoy. La altura real puede ser otra.";

function indexOfText(html: string, text: string): number {
  const index = html.indexOf(text);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

test("the viewport uses the device width at scale 1", () => {
  expect(viewport).toMatchObject({ width: "device-width", initialScale: 1 });
});

test("the sample page is Spanish and shows example data in the PO order", () => {
  const html = renderToStaticMarkup(
    <RootLayout>
      <HomePage />
    </RootLayout>,
  );
  const positions = [
    indexOfText(html, "Datos de ejemplo"),
    indexOfText(html, "7,77 m"),
    indexOfText(html, "Evacuación"),
    indexOfText(html, "Lectura matinal del 22/10 · hace ~16 h"),
    indexOfText(html, "Alerta 6,50 m · Evacuación 7,00 m (fuente: INA)"),
    indexOfText(html, "Última verificación: 22/10 15:17 (ART)"),
  ];

  expect(html).toContain('lang="es"');
  expect([...positions].sort((left, right) => left - right)).toEqual(positions);
  expect(html).not.toContain("Dato viejo");
});

test("a stale reading renders the warning above the height", () => {
  const view = buildRiverPageView(reading(), msAfterMorning(40 * HOUR_MS), succeededVerification());
  const html = renderToStaticMarkup(<RiverStatusPage view={view} />);
  const warning = indexOfText(html, STALE);
  const height = indexOfText(html, "7,77 m");

  expect(warning).toBeLessThan(height);
  expect(html).toContain("Evacuación");
});

test("an empty reading never renders 0 m or a status", () => {
  const view = buildRiverPageView(null, msAfterMorning(HOUR_MS), null);
  const html = renderToStaticMarkup(<RiverStatusPage view={view} />);

  expect(html).toContain("Todavía no hay lecturas");
  expect(html).not.toContain("0,00 m");
  expect(html).not.toContain('data-testid="river-height"');
  expect(html).not.toContain('data-testid="river-status"');
});
