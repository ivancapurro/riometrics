import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import type { EnsoCardView } from "../lib/enso-copy";
import { EnsoCard } from "./enso-card";

const CARD: EnsoCardView = {
  title: "El Niño: está activo y es fuerte",
  paragraphs: [
    "El océano Pacífico está mucho más caliente que lo normal.",
    "Es muy probable (más de 8 de cada 10) que siga así hasta marzo de 2027.",
  ],
  sourceLine: "Dato de NOAA (EE. UU.), actualizado el 8/10. Próxima actualización: 12/11.",
};

describe("the El Niño card", () => {
  test("is a section headed by its title, then one paragraph per text and the source", () => {
    const html = renderToStaticMarkup(<EnsoCard card={CARD} />);

    expect(html).toContain(
      '<section class="enso-card" aria-labelledby="enso-card-title" data-testid="enso-card">',
    );
    expect(html).toContain(
      '<h2 id="enso-card-title" class="enso-card-title">El Niño: está activo y es fuerte</h2>',
    );
    expect(html).toContain(
      '<p class="enso-card-text">El océano Pacífico está mucho más caliente que lo normal.</p>',
    );
    expect(html.match(/class="enso-card-text"/g)?.length).toBe(2);
    expect(html).toContain(
      '<p class="enso-card-source">Dato de NOAA (EE. UU.), actualizado el 8/10. Próxima actualización: 12/11. <a href="https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml" target="_blank" rel="noopener noreferrer">Fuente: NOAA, ENSO Diagnostic Discussion</a></p>',
    );
  });

  test("the source line links to NOAA's ENSO Diagnostic Discussion in a new tab, with noopener", () => {
    const html = renderToStaticMarkup(<EnsoCard card={CARD} />);
    const link = html.match(/<a [^>]*>Fuente: NOAA, ENSO Diagnostic Discussion<\/a>/)?.[0];

    expect(link).toContain(
      'href="https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml"',
    );
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noopener noreferrer"');
  });

  test("with no card nothing is rendered", () => {
    expect(renderToStaticMarkup(<EnsoCard card={null} />)).toBe("");
  });

  test("shows no siglas or technical words outside its source link", () => {
    const html = renderToStaticMarkup(<EnsoCard card={CARD} />).replace(/<a [^>]*>.*?<\/a>/, "");

    expect(html).not.toMatch(/\b(RONI|ONI|ENSO)\b/);
    expect(html).not.toMatch(/anomal|índice|grado/i);
  });
});
