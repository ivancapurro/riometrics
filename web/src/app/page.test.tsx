import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import {
  BRAND_NAME,
  EMPTY_READINGS_TEXT,
  INA_UNAVAILABLE_TEXT,
  LOADING_TEXT,
  MS_PER_HOUR,
  RETRY_LABEL,
  STALE_WARNING_LEAD,
  STATUS_EVACUATION_TEXT,
  VERIFICATION_LABEL,
} from "../lib/constants";
import { buildRiverPageView, loadingPageView, unavailablePageView } from "../lib/river-page-view";
import { formatStaleWarning } from "../lib/stale-warning";
import { formatVerificationLine } from "../lib/verification-line";
import {
  msAfterMorning,
  pageInput,
  reading,
  requireCity,
  succeededVerification,
} from "../test/builders";
import RootLayout, { metadata, viewport } from "./layout";
import HomePage from "./page";

vi.mock("next/font/local", () => ({
  default: () => ({ variable: "--font-barlow-condensed" }),
}));

const READING_DATE = "2026-10-22";
const CITY_NAME = requireCity("paso-de-la-patria").name;
const CITY_RIVER_LINE = "Río Paraná, Corrientes";
const SEVEN_77_METERS = "7,77\u00A0m";
const REFERENCE_LINE = "Alerta 6,50\u00A0m; Evacuación 7,00\u00A0m (fuente: INA)";
const FONT_FILES = [
  "../fonts/barlow-condensed-latin-400-normal.woff2",
  "../fonts/barlow-condensed-latin-600-normal.woff2",
  "../fonts/barlow-condensed-latin-700-normal.woff2",
] as const;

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

test("the display font is self-hosted with next/font, from files in the repo", () => {
  const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");

  expect(layout).toContain("next/font/local");
  expect(layout).not.toContain("next/font/google");
  for (const file of FONT_FILES) {
    expect(existsSync(new URL(file, import.meta.url))).toBe(true);
  }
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
  expect(html).toContain(BRAND_NAME);
  expect(html).toContain(LOADING_TEXT);
  expect(html).not.toContain("Datos de ejemplo");
  expect(html).not.toContain(SEVEN_77_METERS);
  expect(html).not.toContain(VERIFICATION_LABEL);
  expect(html).not.toContain(STALE_WARNING_LEAD);
  expect(html).not.toContain("dangerouslySetInnerHTML");
});

test("the brand sits on top, the city selector under it, and the city title under that", () => {
  const html = renderToStaticMarkup(<HomePage />);

  expect(html).toContain(`<p class="brand">${BRAND_NAME}</p>`);
  expect(html).toContain(`<h1 class="city-title">${CITY_NAME}</h1>`);
  expect(html).toContain(`<p class="city-river">${CITY_RIVER_LINE}</p>`);
  expect(indexOfText(html, `class="brand"`)).toBeLessThan(indexOfText(html, `id="city-select"`));
  expect(indexOfText(html, `id="city-select"`)).toBeLessThan(
    indexOfText(html, `class="city-title"`),
  );
});

function noop(): void {}

test("the city title is visible above the reading and the document title is the brand", () => {
  const view = buildRiverPageView(
    pageInput({
      trendBase: reading({ height: "7,65", calendarDate: "2026-10-21" }),
      verification: null,
    }),
  );
  const html = renderToStaticMarkup(
    <>
      <HomePage />
      <RiverStatusPage view={view} onRetry={noop} />
    </>,
  );
  const title = indexOfText(html, CITY_NAME);
  const height = indexOfText(html, SEVEN_77_METERS);

  expect(html).toContain(`<h1 class="city-title">${CITY_NAME}</h1>`);
  expect(html).not.toContain("sr-only");
  expect(title).toBeLessThan(height);
  expect(metadata.title).toBe(BRAND_NAME);
});

test("loading shows no numbers", () => {
  const html = renderToStaticMarkup(<RiverStatusPage view={loadingPageView()} onRetry={noop} />);

  expect(html).toContain(LOADING_TEXT);
  expect(visibleText(html)).not.toMatch(/\d/);
  expect(html).not.toContain(RETRY_LABEL);
});

test("INA no responde shows no numbers and a retry button", () => {
  const html = renderToStaticMarkup(
    <RiverStatusPage view={unavailablePageView()} onRetry={noop} />,
  );

  expect(html).toContain(INA_UNAVAILABLE_TEXT);
  expect(html).toContain(RETRY_LABEL);
  expect(html).toContain('type="button"');
  expect(visibleText(html)).not.toMatch(/\d/);
  expect(html).not.toContain("0,00\u00A0m");
  expect(html).not.toContain('data-testid="river-height"');
});

test("sin dato has its own text and never shows 0 m", () => {
  const view = buildRiverPageView(
    pageInput({ reading: null, now: msAfterMorning(MS_PER_HOUR), verification: null }),
  );
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);

  expect(html).toContain(EMPTY_READINGS_TEXT);
  expect(html).not.toContain("0,00\u00A0m");
  expect(html).not.toContain('data-testid="river-height"');
  expect(html).not.toContain('data-testid="river-status"');
  expect(html).not.toContain(RETRY_LABEL);
  expect(html).toContain(REFERENCE_LINE);
});

test("a reading renders height, status, the readout, and the trend in that order", () => {
  const view = buildRiverPageView(
    pageInput({
      trendBase: reading({ height: "7,65", calendarDate: "2026-10-21" }),
      verification: null,
    }),
  );
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const positions = [
    indexOfText(html, SEVEN_77_METERS),
    indexOfText(html, STATUS_EVACUATION_TEXT),
    indexOfText(html, "Medido el 22/10 a las 6:00"),
    indexOfText(html, "Subió 12\u00A0cm desde el 21/10"),
    indexOfText(html, REFERENCE_LINE),
  ];

  expect([...positions].sort((left, right) => left - right)).toEqual(positions);
  expect(html).toContain('<div class="river-readout">');
  expect(html).not.toContain("dangerouslySetInnerHTML");
  expect(html).not.toContain(VERIFICATION_LABEL);
  expect(html).not.toContain(STALE_WARNING_LEAD);
});

test("a city without levels renders the height with no status and no reference line", () => {
  const view = buildRiverPageView(pageInput({ levels: null }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);

  expect(html).toContain(SEVEN_77_METERS);
  expect(html).not.toContain('data-testid="river-status"');
  expect(html).not.toContain('class="river-reference"');
});

test("a succeeded verification comes after the reference levels", () => {
  const verification = succeededVerification();
  const view = buildRiverPageView(pageInput({ verification }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const reference = indexOfText(html, REFERENCE_LINE);
  const verified = indexOfText(html, formatVerificationLine(verification));

  expect(verified).toBeGreaterThan(reference);
});

test("a stale reading renders the warning above the height", () => {
  const view = buildRiverPageView(pageInput({ now: msAfterMorning(40 * MS_PER_HOUR) }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const warning = indexOfText(html, formatStaleWarning(READING_DATE));
  const height = indexOfText(html, SEVEN_77_METERS);

  expect(warning).toBeLessThan(height);
  expect(html).toContain(STATUS_EVACUATION_TEXT);
});
