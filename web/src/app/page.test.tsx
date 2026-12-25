import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import { cityHeadline } from "../lib/cities";
import {
  BRAND_NAME,
  CITY_REVALIDATE_SECONDS,
  EMPTY_READINGS_TEXT,
  INA_UNAVAILABLE_TEXT,
  LOADING_TEXT,
  MS_PER_HOUR,
  NEXT_BUILD_PHASE,
  PREFECTURA_API_PATH,
  PREFECTURA_PRIMARY_SOURCE_LABEL,
  PREFECTURA_SOURCE,
  RETRY_LABEL,
  SITE_ORIGIN,
  STALE_WARNING_LEAD,
  STATUS_EVACUATION_TEXT,
  VERIFICATION_LABEL,
} from "../lib/constants";
import { CitySnapshotUnavailableError } from "../lib/errors";
import { HOME_META_TITLE } from "../lib/home-metadata";
import { buildRiverPageView, loadingPageView, unavailablePageView } from "../lib/river-page-view";
import { formatStaleWarning } from "../lib/stale-warning";
import { formatVerificationLine } from "../lib/verification-line";
import {
  msAfterMorning,
  pageInput,
  rawObservation,
  rawSeries,
  reading,
  requireCity,
  succeededVerification,
} from "../test/builders";
import RootLayout, { metadata as rootMetadata, viewport } from "./layout";
import HomePage, { revalidate } from "./page";

vi.mock("next/font/local", () => ({
  default: () => ({ variable: "--font-barlow-condensed" }),
}));

const NOAA_DISCUSSION_FIXTURE = "noaa-ensodisc-2026-11-04.shtml";
const NOAA_RONI_FIXTURE = "noaa-roni-2026-11-04.txt";
const NOAA_HOST = "www.cpc.ncep.noaa.gov";
const EL_NINO_TITLE = "El Niño: está activo y es fuerte";

function noaaFixture(name: string): string {
  return readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url), "utf8");
}

function isNoaaUrl(url: string): boolean {
  return new URL(url).host === NOAA_HOST;
}

function stubNoaaFetch(respond: (url: string) => Promise<Response>): string[] {
  const requested: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requested.push(url);
    return await respond(url);
  });
  return requested;
}

function stubNoaaFixtures(): string[] {
  return stubNoaaFetch(async (url) => {
    if (!isNoaaUrl(url)) {
      throw new TypeError("sin red en los tests");
    }
    const name = url.endsWith(".shtml") ? NOAA_DISCUSSION_FIXTURE : NOAA_RONI_FIXTURE;
    return new Response(noaaFixture(name));
  });
}

function stubNoaaUnreachable(): string[] {
  return stubNoaaFetch(async () => {
    throw new TypeError("sin red en los tests");
  });
}

function stubRiverSources(): void {
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes(PREFECTURA_API_PATH)) {
      return new Response(PREFECTURA_BODY);
    }
    if (url.includes("alerta.ina.gob.ar")) {
      return new Response(INA_BODY);
    }
    throw new TypeError("sin red en los tests");
  });
}

beforeEach(() => {
  vi.stubEnv("NEXT_PHASE", NEXT_BUILD_PHASE);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  stubNoaaUnreachable();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const PREFECTURA_NEWER_NOW = new Date("2026-11-03T12:00:00.000Z");
const INA_BODY = rawSeries([
  rawObservation({ timestart: "2026-11-03T06:00:00.000Z", valorText: "5.40" }),
]);
const PREFECTURA_BODY = JSON.stringify({
  stations: {
    "paso-de-la-patria": {
      height_m: 6.15,
      observed_at_art: "2026-11-03T08:00:00-03:00",
      prefectura_id: "120",
    },
  },
  source: PREFECTURA_SOURCE,
});
const READING_DATE = "2026-10-22";
const CITY_HEADLINE = cityHeadline(requireCity("paso-de-la-patria"));
const CITY_RIVER_LINE = "Río Paraná, Corrientes";
const SEVEN_77_METERS = "7,77\u00A0m";
const REFERENCE_LINE =
  "Alerta 6,50\u00A0m; Evacuación 7,00\u00A0m. Fuente: INA (Inst. Nacional del Agua).";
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

test("the root metadata sets metadataBase and canonical / with the existing description", () => {
  expect(rootMetadata.metadataBase?.toString()).toBe(`${SITE_ORIGIN}/`);
  expect(rootMetadata.alternates?.canonical).toBe("/");
  expect(rootMetadata.description).toBe(
    "Altura de los ríos del Litoral, estado frente a los niveles del INA y antigüedad de la lectura.",
  );
});

test("the page text follows the phone's text size setting", () => {
  expect(rootMetadata.other).toEqual({ "text-scale": "scale" });
});

test("large system text gives the brand, the calendar and the comparison rows of their own", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  const narrow = css.split("@container page (inline-size < 17rem)").slice(1).join("\n");

  expect(cssDeclarations(css, ".river-page")).toContain("container: page / inline-size");
  expect(narrow).toContain(".mobile-nav {\n    grid-row: 2;");
  expect(narrow).toContain(".river-past-day-picker {\n    flex-basis: 100%;");
  expect(narrow).toContain(".river-comparison-list {\n    grid-template-columns: minmax(0, 1fr);");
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

function mediaBlock(css: string, header: string): string {
  const start = css.indexOf(header);
  expect(start, header).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    const char = css[index];
    if (char === "{") {
      depth += 1;
    }
    if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return css.slice(open + 1, index);
      }
    }
  }
  throw new Error(`unclosed ${header}`);
}

function cssDeclarations(css: string, selector: string): string {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const declarations = rules
    .filter((rule) => (rule[1] ?? "").split(",").some((item) => item.trim() === selector))
    .map((rule) => rule[2] ?? "");
  expect(declarations.length, `${selector} has a rule`).toBeGreaterThan(0);
  return declarations.join("\n");
}

test("phones get 44 px touch targets on the picker, the period buttons, and the retry button", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("--touch-target: 2.75rem");
  for (const selector of [".city-select", ".history-period-button", ".retry-button"]) {
    expect(cssDeclarations(css, selector)).toContain("min-height: var(--touch-target)");
  }
  expect(cssDeclarations(css, ".history-period-button")).toContain("width: 100%");
});

test("the city title scales with clamp and balances its lines", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("--text-title: clamp(");
  expect(cssDeclarations(css, ".city-title")).toContain("text-wrap: balance");
});

test("the logo scales from its own clamp token and the sources footer spans both columns", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("--text-brand: clamp(");
  expect(cssDeclarations(css, ".brand")).toContain("font-size: var(--text-brand)");
  expect(cssDeclarations(css, ".sources")).toContain("grid-column: 1 / -1");
});

test("from 64 rem the height spans the top and text is capped at 55ch", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("@media (min-width: 64rem)");
  expect(css).toContain("grid-template-columns: subgrid");
  expect(css).toContain("--measure: 55ch");
});

test("from 64 rem the data cards sit beside the trend block and the reading column cannot collapse", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("--reading-column-min: 28rem");
  expect(cssDeclarations(css, ".river-page")).toContain(
    "minmax(var(--reading-column-min), 1fr) minmax(0, var(--chart-column))",
  );
  expect(cssDeclarations(css, ".river")).toContain("grid-column: 1 / -1");
  expect(cssDeclarations(css, ".river-follow")).toContain("grid-column: 1");
  expect(cssDeclarations(css, ".river-flow")).toContain("grid-column: 2");
});

test("from 64 rem both columns end level and the INA trend spans the row under them", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  const forecast = cssDeclarations(css, ".river-forecast");

  expect(cssDeclarations(css, ".river-columns")).toContain("align-items: stretch");
  expect(cssDeclarations(css, ".river-flow")).not.toContain("align-self");
  expect(cssDeclarations(css, ".river-follow")).not.toContain("align-self");
  expect(forecast).toContain("grid-column: 1 / -1");
  expect(forecast).toContain("grid-row: 4");
});

test("the Prefectura chart keeps its usual height on phones and fills its card from 64 rem", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  const desktop = css.slice(css.lastIndexOf("@media (min-width: 64rem)"));
  const phones = css.slice(0, css.length - desktop.length);

  expect(cssDeclarations(phones, ".prefectura-history-canvas")).toContain("display: contents");
  expect(cssDeclarations(phones, ".prefectura-history-chart svg")).toContain("height: auto");
  expect(cssDeclarations(desktop, ".river-prefectura-history")).toContain("flex: 1 1 auto");
  expect(cssDeclarations(desktop, ".prefectura-history-chart")).toContain("min-height: 16.25rem");
  expect(cssDeclarations(desktop, ".prefectura-history-canvas")).toContain("position: absolute");
  expect(cssDeclarations(desktop, ".prefectura-history-canvas svg")).toContain("height: 100%");
});

test("from 64 rem the upstream strip sits above the height, and only the board fixes that row", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(cssDeclarations(css, ".river-columns > .upstream-strip")).toContain("grid-row: 1");
  expect(cssDeclarations(css, ".river-columns > .river")).toContain("grid-row: 2");
  expect(cssDeclarations(css, ".river-flow")).toContain("grid-row: 3");
  expect(cssDeclarations(css, ".river-follow")).toContain("grid-row: 3");
  expect(cssDeclarations(css, ".river")).not.toContain("grid-row");
});

test("phones place compact upstream chips in two columns and the desktop row stays a wrap", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
  const phones = mediaBlock(css, "@media (max-width: 63.99rem)");
  const list = cssDeclarations(phones, ".upstream-strip-list");

  expect(list).toContain("display: grid");
  expect(list).toContain("grid-template-columns: repeat(2, minmax(0, 1fr))");
  expect(list).toContain("grid-auto-flow: row");
  expect(cssDeclarations(phones, ".upstream-chip")).toContain("min-width: 0");
  expect(cssDeclarations(phones, ".upstream-chip")).toContain("padding-block: 0.2rem");
  expect(cssDeclarations(phones, ".upstream-chip")).toContain(
    "container: upstream-chip / inline-size",
  );
  expect(cssDeclarations(css, ".upstream-chip-head")).toContain("flex-wrap: wrap");
  expect(cssDeclarations(css, ".upstream-chip-trend")).toContain("flex-wrap: wrap");
  expect(cssDeclarations(css, ".upstream-chip-trend")).toContain("margin-block-start: auto");
  expect(cssDeclarations(css, ".upstream-name")).toContain("overflow-wrap: break-word");
  expect(cssDeclarations(css, ".upstream-height")).toContain("overflow-wrap: normal");
  expect(cssDeclarations(css, ".upstream-strip")).toContain(
    "container: upstream-strip / inline-size",
  );
  const narrowStrip = mediaBlock(css, "@container upstream-strip (inline-size < 19.5rem)");
  expect(cssDeclarations(narrowStrip, ".upstream-strip-list")).toContain(
    "grid-template-columns: minmax(0, 1fr)",
  );
  const narrowChip = mediaBlock(css, "@container upstream-chip (inline-size < 8.25rem)");
  expect(cssDeclarations(narrowChip, ".upstream-chip-trend")).toContain("flex-direction: column");
  expect(cssDeclarations(narrowChip, ".upstream-sep")).toContain("display: none");
  expect(cssDeclarations(css, ".upstream-strip-list")).toContain("display: flex");
  expect(cssDeclarations(css, ".upstream-strip-list")).toContain("flex-wrap: wrap");
  expect(mediaBlock(css, "@media (min-width: 64rem)")).not.toContain(".upstream-strip-list");
});

test("keyboard focus is visible and motion is opt-in", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).toContain("a:focus-visible");
  expect(css).toContain("--focus-ring:");
  expect(css).toContain("prefers-reduced-motion: no-preference");
});

test("the home page HTML carries the height that the board starts from, Prefectura's when it is newer", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(PREFECTURA_NEWER_NOW);
  stubRiverSources();

  const html = renderToStaticMarkup(await HomePage());

  expect(html).toContain("6,15\u00A0m");
  expect(html).toContain(PREFECTURA_PRIMARY_SOURCE_LABEL);
  expect(html).not.toContain("5,40\u00A0m");
  expect(html).not.toContain(LOADING_TEXT);
});

test("the home page renews its height as often as the city pages", () => {
  const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

  expect(revalidate).toBe(CITY_REVALIDATE_SECONDS);
  expect(source).toContain(`export const revalidate = ${CITY_REVALIDATE_SECONDS};`);
});

test("a renewal with INA and Prefectura down throws, so the last good home page stays", async () => {
  vi.stubEnv("NEXT_PHASE", "");

  await expect(HomePage()).rejects.toBeInstanceOf(CitySnapshotUnavailableError);
});

test("a build with no reading starts in Spanish without sample data or a height", async () => {
  const page = await HomePage();
  const html = renderToStaticMarkup(<RootLayout>{page}</RootLayout>);

  expect(html).toContain('lang="es"');
  expect(html).toContain(BRAND_NAME);
  expect(html).toContain(LOADING_TEXT);
  expect(html).not.toContain("Datos de ejemplo");
  expect(html).not.toContain(SEVEN_77_METERS);
  expect(html).not.toContain(VERIFICATION_LABEL);
  expect(html).not.toContain(STALE_WARNING_LEAD);
  expect(html).not.toContain("dangerouslySetInnerHTML");
  expect(html).not.toContain(" style=");
  expect(html).not.toContain("<style");
});

test("the brand sits on top, the city selector under it, and the city title under that", async () => {
  const html = renderToStaticMarkup(await HomePage());

  expect(html).toContain(`<p class="brand" role="img" aria-label="${BRAND_NAME}">`);
  expect(html).toContain(`<h1 class="city-title">${CITY_HEADLINE}</h1>`);
  expect(html).toContain(`<p class="city-river">${CITY_RIVER_LINE}</p>`);
  expect(indexOfText(html, `class="brand"`)).toBeLessThan(indexOfText(html, `id="city-select"`));
  expect(indexOfText(html, `id="city-select"`)).toBeLessThan(
    indexOfText(html, `class="city-title"`),
  );
});

function noop(): void {}

test("the city headline is visible above the reading and the document title covers every river", async () => {
  const view = buildRiverPageView(
    pageInput({
      trendBase: reading({ height: "7,65", calendarDate: "2026-10-21" }),
      verification: null,
    }),
  );
  const page = await HomePage();
  const html = renderToStaticMarkup(
    <>
      {page}
      <RiverStatusPage view={view} onRetry={noop} />
    </>,
  );
  const title = indexOfText(html, CITY_HEADLINE);
  const height = indexOfText(html, SEVEN_77_METERS);

  expect(html).toContain(`<h1 class="city-title">${CITY_HEADLINE}</h1>`);
  expect(html).not.toContain("sr-only");
  expect(title).toBeLessThan(height);
  expect(html).toContain(`<title>${HOME_META_TITLE}</title>`);
});

test("loading shows no numbers", () => {
  const html = renderToStaticMarkup(<RiverStatusPage view={loadingPageView()} onRetry={noop} />);

  expect(html).toContain(LOADING_TEXT);
  expect(visibleText(html)).not.toMatch(/\d/);
  expect(html).not.toContain(RETRY_LABEL);
});

test("the unavailable state shows no numbers and renders a retry button", () => {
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

test("the no-data state has its own text and never shows 0 m", () => {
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
    indexOfText(html, "Medido el 22/10 por la mañana, hace ~16 h"),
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
  const view = buildRiverPageView(pageInput({ now: msAfterMorning(40 * MS_PER_HOUR + 1) }));
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
  const warning = indexOfText(html, formatStaleWarning(READING_DATE));
  const height = indexOfText(html, SEVEN_77_METERS);

  expect(warning).toBeLessThan(height);
  expect(html).toContain(STATUS_EVACUATION_TEXT);
});

test("the home page reads NOAA from its two public pages", async () => {
  const requested = stubNoaaFixtures();

  await HomePage();

  expect(requested.filter(isNoaaUrl)).toEqual([
    "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml",
    "https://www.cpc.ncep.noaa.gov/data/indices/RONI.ascii.txt",
  ]);
});

test("a NOAA outage builds the page with no El Niño card and no error text", async () => {
  const html = renderToStaticMarkup(await HomePage());

  expect(html).not.toContain('data-testid="enso-card"');
  expect(html).not.toContain(EL_NINO_TITLE);
  expect(html).toContain(LOADING_TEXT);
});

test("with NOAA's pages the home page shows the El Niño card between the board and the sources", async () => {
  stubNoaaFixtures();

  const html = renderToStaticMarkup(await HomePage());

  expect(html).toContain(`<h2 id="enso-card-title" class="enso-card-title">${EL_NINO_TITLE}</h2>`);
  expect(html.indexOf('data-testid="enso-card"')).toBeLessThan(
    html.indexOf('<section class="sources"'),
  );
  expect(html).toContain("NOAA: la agencia de clima de Estados Unidos");
});

test("the El Niño card is a bordered sheet with a bold title and a muted source", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(cssDeclarations(css, ".enso-card")).toContain("border: 1px solid var(--color-frame)");
  expect(cssDeclarations(css, ".enso-card")).toContain("background: var(--color-sheet)");
  expect(cssDeclarations(css, ".enso-card-title")).toContain("font-weight: 700");
  expect(cssDeclarations(css, ".enso-card-source")).toContain("color: var(--color-muted)");
});

test("from 64 rem the El Niño card spans both columns with the other closing sections", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(cssDeclarations(css, ".river-follow")).toContain("grid-column: 1");
  expect(cssDeclarations(css, ".enso-card")).toContain("grid-column: 1 / -1");
});

test("the satellite card uses the same card box and title as the El Niño card", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(cssDeclarations(css, ".satellite-card")).toContain(cssDeclarations(css, ".enso-card"));
  expect(cssDeclarations(css, ".satellite-card-title")).toContain(
    cssDeclarations(css, ".enso-card-title"),
  );
  expect(cssDeclarations(css, ".satellite-attribution")).toContain(
    cssDeclarations(css, ".enso-card-source"),
  );
});

test("from 64 rem the satellite card spans both columns below the El Niño card", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(cssDeclarations(css, ".satellite-card")).toContain("grid-column: 1 / -1");
});

test("the satellite sides stack on a narrow phone and sit side by side from 40 rem", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(cssDeclarations(css, ".satellite-pair")).toContain("flex-direction: column");
  expect(css).toContain("@media (min-width: 40rem)");
  expect(cssDeclarations(css, ".satellite-pair")).toContain("flex-direction: row");
  expect(cssDeclarations(css, ".satellite-side-height")).toContain(
    "font-size: clamp(1.85rem, 7vw, 2.75rem)",
  );
  expect(cssDeclarations(css, ".satellite-side-date")).toContain(
    "font-size: clamp(1.35rem, 4.5vw, 1.85rem)",
  );
});

test("the satellite card does not capture touch, so the page still scrolls under a finger", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(css).not.toContain("touch-action");
});

test("each satellite photo keeps the 712 by 488 crop ratio", () => {
  const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

  expect(cssDeclarations(css, ".satellite-frame")).toContain("aspect-ratio: 712 / 488");
});
