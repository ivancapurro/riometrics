// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, type MockInstance, test, vi } from "vitest";
import { findCity } from "../lib/cities";
import { LOADING_TEXT } from "../lib/constants";
import type { CitySnapshot } from "../lib/load-city-snapshot";
import { buildRiverPageView } from "../lib/river-page-view";
import type { UpstreamGaugeReading } from "../lib/upstream-stations";
import { pageInput, rawObservation, rawSeries, requireCity } from "../test/builders";
import { deferredResponse, flushPendingWork } from "../test/fetch-stubs";
import { satelliteDataFixture } from "../test/satellite-fixture";
import { CityPage } from "./city-page";

const PASO_SERIES_ID = 18;
const CORRIENTES_SERIES_ID = 19;
const PASO_SERIES_PATH = `/series/${PASO_SERIES_ID}/`;
const CORRIENTES_SERIES_PATH = `/series/${CORRIENTES_SERIES_ID}/`;
const SANTA_FE_SERIES_ID = 30;
const GOYA_SERIES_ID = 23;
const SERIES_ID_IN_URL = /series\/(\d+)\//;
const READING_BY_SERIES_ID = new Map<number, string>([
  [PASO_SERIES_ID, "9.99"],
  [SANTA_FE_SERIES_ID, "3.21"],
  [GOYA_SERIES_ID, "1.11"],
]);
const SATELLITE_CREDIT_WORD = "Imágenes";
const SATELLITE_CREDIT_LINE = "Imágenes satelitales: Copernicus Sentinel-2";

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("the page asks INA only for the city in the URL, never for the default city first", async () => {
  window.history.replaceState(null, "", "/?ciudad=goya");
  const requested: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requested.push(url);
    return new Response("[]", { status: 200 });
  });

  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);

  await waitFor(() => {
    expect(requested.length).toBeGreaterThan(0);
  });
  expect(requested.join("\n")).toContain("/a5/obs/puntual/series/23/observaciones");
  expect(requested.join("\n")).not.toContain("/series/18/");
  expect(requested.join("\n")).not.toContain("estacion_id=19");
});

test("a slow reading of the city left behind never paints under the city chosen next", async () => {
  window.history.replaceState(null, "", "/?ciudad=paso-de-la-patria");
  const slowPaso = deferredResponse();
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes(PASO_SERIES_PATH)) {
      return slowPaso.promise;
    }
    if (url.includes(CORRIENTES_SERIES_PATH)) {
      return new Response(
        rawSeries([rawObservation({ seriesId: CORRIENTES_SERIES_ID, valorText: "6.50" })]),
        { status: 200 },
      );
    }
    return new Response("[]", { status: 200 });
  });
  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);

  fireEvent.change(await screen.findByTestId("city-select"), {
    target: { value: "corrientes" },
  });
  expect((await screen.findByTestId("river-height")).textContent).toContain("6,50");
  await act(async () => {
    slowPaso.resolve(
      new Response(rawSeries([rawObservation({ seriesId: PASO_SERIES_ID, valorText: "9.99" })]), {
        status: 200,
      }),
    );
    await flushPendingWork();
  });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Altura del río en Corrientes",
  );
  expect(screen.getByTestId("river-height").textContent).toContain("6,50");
  expect(document.body.textContent).not.toContain("9,99");
});

test("the document title names the city the page opens on", async () => {
  window.history.replaceState(null, "", "/?ciudad=goya");
  vi.stubGlobal("fetch", async () => new Response("[]", { status: 200 }));

  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);

  await waitFor(() => {
    expect(document.title).toBe("Altura del río en Goya | Riometrics");
  });
});

test("a page fixed to a city leaves the document title to the route metadata", () => {
  const goya = findCity("goya");
  if (goya === null) {
    throw new Error("goya must be in the city catalog");
  }

  const html = renderToStaticMarkup(
    <CityPage enso={null} satelliteManifest={satelliteDataFixture} fixedCity={goya} />,
  );

  expect(html).not.toContain("<title>");
});

test("the sources footer lists exactly the acronyms that appear elsewhere on the page", async () => {
  window.history.replaceState(null, "", "/?ciudad=paso-de-la-patria");
  vi.stubGlobal("fetch", async () => new Response("[]", { status: 200 }));

  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);

  const footer = await screen.findByTestId("sources");
  const listed = within(footer)
    .getAllByRole("listitem")
    .map((item) => item.textContent?.split(" ")[0])
    .filter((word) => word !== SATELLITE_CREDIT_WORD);
  const elsewhere = wordsOutside(footer);
  const shown = ["INA"].filter((code) => elsewhere.has(code));

  expect(listed).toEqual(shown);
  expect(listed).toEqual(["INA"]);
});

function wordsOutside(footer: HTMLElement): Set<string> {
  const words = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (!footer.contains(node)) {
      for (const word of (node.textContent ?? "").split(/[^A-Za-z0-9]+/)) {
        words.add(word);
      }
    }
  }
  return words;
}

test("the sources footer is the last section of the page", () => {
  const html = renderToStaticMarkup(
    <CityPage enso={null} satelliteManifest={satelliteDataFixture} />,
  );

  expect(html.lastIndexOf("<section")).toBe(html.indexOf('<section class="sources"'));
});

const EL_NINO_CARD = {
  title: "El Niño: está activo y es fuerte",
  paragraphs: ["El océano Pacífico está mucho más caliente que lo normal."],
  sourceLine: "Dato de NOAA (EE. UU.), actualizado el 8/10.",
};

test("the El Niño card sits after the satellite card and before the sources footer", () => {
  const html = renderToStaticMarkup(
    <CityPage enso={EL_NINO_CARD} satelliteManifest={satelliteDataFixture} />,
  );

  expect(html.indexOf('data-testid="enso-card"')).toBeGreaterThan(
    html.indexOf('data-testid="satellite-card"'),
  );
  expect(html.indexOf('data-testid="enso-card"')).toBeLessThan(
    html.indexOf('<section class="sources"'),
  );
});

test("the satellite card sits between the rain forecast and the El Niño card", () => {
  const html = renderToStaticMarkup(
    <CityPage enso={EL_NINO_CARD} satelliteManifest={satelliteDataFixture} />,
  );

  expect(html.indexOf('data-testid="rain-forecast"')).toBeLessThan(
    html.indexOf('data-testid="satellite-card"'),
  );
  expect(html.indexOf('data-testid="satellite-card"')).toBeLessThan(
    html.indexOf('data-testid="enso-card"'),
  );
});

test("the satellite card and its credit follow the city, and vanish for a city without a pair", async () => {
  window.history.replaceState(null, "", "/?ciudad=corrientes");
  vi.stubGlobal("fetch", async () => new Response("[]", { status: 200 }));
  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);

  await waitFor(() => {
    expect(
      document.querySelector(".satellite-side-latest .satellite-side-label")?.textContent,
    ).toBe("Última imagen");
  });
  expect(screen.getByTestId("sources").textContent).toContain(SATELLITE_CREDIT_LINE);

  fireEvent.change(await screen.findByTestId("city-select"), { target: { value: "goya" } });

  await waitFor(() => {
    expect(screen.queryByTestId("satellite-card")).toBeNull();
  });
  expect(screen.getByTestId("sources").textContent).not.toContain(SATELLITE_CREDIT_LINE);
});

test("a city without a pair gets no satellite section and no credit line", async () => {
  window.history.replaceState(null, "", "/?ciudad=goya");
  vi.stubGlobal("fetch", async () => new Response("[]", { status: 200 }));

  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);

  await waitFor(() => {
    expect(document.title).toBe("Altura del río en Goya | Riometrics");
  });
  expect(screen.queryByTestId("satellite-card")).toBeNull();
  expect(document.body.innerHTML).not.toContain("satelite");
});

test("the footer lists NOAA only when the El Niño card is on the page", () => {
  const withCard = renderToStaticMarkup(
    <CityPage enso={EL_NINO_CARD} satelliteManifest={satelliteDataFixture} />,
  );
  const withoutCard = renderToStaticMarkup(
    <CityPage enso={null} satelliteManifest={satelliteDataFixture} />,
  );

  expect(withCard).toContain(
    "<li>NOAA: la agencia de clima de Estados Unidos (de ahí sale el dato de El Niño y La Niña)</li>",
  );
  expect(withoutCard).not.toContain("NOAA:");
  expect(withoutCard).not.toContain('data-testid="enso-card"');
});

test("the page never says its content was updated by hand", () => {
  const html = renderToStaticMarkup(
    <CityPage enso={null} satelliteManifest={satelliteDataFixture} />,
  );

  expect(html).not.toMatch(/actualizad\S* a mano/i);
});

const REMOVED_CLIMATE_SECTION_TEXTS: ReadonlyArray<readonly [label: string, text: string]> = [
  ["climate outlook heading", "Perspectiva del clima"],
  ["outlook bulletin label", "Boletín de Perspectivas"],
  ["NOAA notice link", "Ver el aviso de NOAA"],
  ["INA bulletins link", "Ver los boletines del INA"],
];

test.each(REMOVED_CLIMATE_SECTION_TEXTS)(
  "the page never brings back the removed climate outlook section (%s)",
  (_label, text) => {
    const html = renderToStaticMarkup(
      <CityPage enso={null} satelliteManifest={satelliteDataFixture} />,
    );

    expect(html).not.toContain(text);
  },
);

test("the first HTML shows the default city heading and the loading text, with no board yet", () => {
  const html = renderToStaticMarkup(
    <CityPage enso={null} satelliteManifest={satelliteDataFixture} />,
  );

  expect(html).toContain('<h1 class="city-title">Altura del río en Paso de la Patria</h1>');
  expect(html).toContain("Cargando la lectura del INA");
  expect(html).not.toContain('data-testid="river-history"');
});

test("with a snapshot of the default city, the first HTML shows its height instead of the loading text", () => {
  const html = renderToStaticMarkup(
    <CityPage
      enso={null}
      satelliteManifest={satelliteDataFixture}
      snapshot={snapshotOf("paso-de-la-patria")}
    />,
  );

  expect(html).toContain("7,77\u00A0m");
  expect(html).not.toContain(LOADING_TEXT);
});

test("the default city's snapshot never paints under the city in the URL", async () => {
  window.history.replaceState(null, "", "/?ciudad=goya");
  const pending = deferredResponse();
  vi.stubGlobal("fetch", async () => pending.promise);

  render(
    <CityPage
      enso={null}
      satelliteManifest={satelliteDataFixture}
      snapshot={snapshotOf("paso-de-la-patria")}
    />,
  );

  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
    "Altura del río en Goya",
  );
  expect(document.body.textContent).not.toContain("7,77");
});

test("switching city leaves one river board on the page, with no trace of the city before", async () => {
  window.history.replaceState(null, "", "/?ciudad=paso-de-la-patria");
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", async (url: string) => readingByCityFetch(url));
  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);
  await waitFor(() => {
    expect(document.body.textContent).toContain("9,99");
  });

  await chooseCity("santa-fe");
  await waitFor(() => {
    expect(document.body.textContent).toContain("3,21");
  });
  expectSingleBoardShowing({ heading: "Altura del río en Santa Fe", height: "3,21" });
  expect(document.body.textContent).not.toContain("9,99");
  expect(screen.queryByTestId("satellite-card")).not.toBeNull();

  await chooseCity("goya");
  await waitFor(() => {
    expect(document.body.textContent).toContain("1,11");
  });
  expectSingleBoardShowing({ heading: "Altura del río en Goya", height: "1,11" });
  expect(document.body.textContent).not.toContain("3,21");
  expect(screen.queryByTestId("satellite-card")).toBeNull();
  expectMobileNavTogglesAndDismisses();

  expect(keyWarnings(consoleError)).toEqual([]);
});

test("picking a section-navigation item closes the menu and scrolls to the section", async () => {
  window.history.replaceState(null, "", "/?ciudad=paso-de-la-patria");
  vi.stubGlobal("fetch", async (url: string) => readingByCityFetch(url));
  render(<CityPage enso={null} satelliteManifest={satelliteDataFixture} />);
  await waitFor(() => {
    expect(document.body.textContent).toContain("9,99");
  });

  const scrollIntoView = vi
    .spyOn(HTMLElement.prototype, "scrollIntoView")
    .mockImplementation(() => undefined);
  fireEvent.click(screen.getByTestId("mobile-nav-toggle"));
  const target = document.getElementById("past-day-label");
  expect(target).not.toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Altura de un día" }));
  expect(screen.getByTestId("mobile-nav-toggle").getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByTestId("mobile-nav-panel")).toBeNull();
  expect(scrollIntoView).toHaveBeenCalledWith({
    behavior: expect.any(String),
    block: "start",
  });
  expect(scrollIntoView.mock.instances).toContain(target);
  scrollIntoView.mockRestore();
});

test("the upstream strip follows the current reading in the sections menu only when rendered", async () => {
  const pending = deferredResponse();
  vi.stubGlobal("fetch", async () => pending.promise);
  const formosa = requireCity("formosa");

  const withoutReadings = render(
    <CityPage
      enso={null}
      satelliteManifest={satelliteDataFixture}
      fixedCity={formosa}
      snapshot={formosaSnapshot(null)}
    />,
  );
  fireEvent.click(screen.getByTestId("mobile-nav-toggle"));
  expect(screen.getByTestId("mobile-nav-panel").textContent).not.toContain("Aguas arriba");
  expect(screen.queryByTestId("upstream-strip")).toBeNull();
  expect(sectionLabels()[0]).toBe("Lectura actual");
  withoutReadings.unmount();

  render(
    <CityPage
      enso={null}
      satelliteManifest={satelliteDataFixture}
      fixedCity={formosa}
      snapshot={formosaSnapshot("pilcomayo")}
    />,
  );
  fireEvent.click(screen.getByTestId("mobile-nav-toggle"));
  await waitFor(() => {
    expect(sectionLabels().slice(0, 2)).toEqual(["Lectura actual", "Aguas arriba"]);
  });
  expect(screen.getAllByTestId("upstream-strip")).toHaveLength(1);
});

function formosaSnapshot(gaugeSlug: string | null): CitySnapshot {
  const city = requireCity("formosa");
  const gauge: UpstreamGaugeReading = {
    heightM: 2.77,
    estado: "CRECE",
    variationM: 0.1,
    observedAt: null,
  };
  return {
    city,
    view: buildRiverPageView(pageInput({ verification: null })),
    prefecturaLine: null,
    prefectura: {
      kind: "unavailable",
      line: "Prefectura: sin dato",
      gauges: gaugeSlug === null ? {} : { [gaugeSlug]: gauge },
    },
  };
}

function snapshotOf(slug: string): CitySnapshot {
  return {
    city: requireCity(slug),
    view: buildRiverPageView(pageInput({ verification: null })),
    prefecturaLine: null,
    prefectura: { kind: "unavailable", line: "Prefectura: sin dato", gauges: {} },
  };
}

function sectionLabels(): (string | null)[] {
  const links = screen.getByTestId("mobile-nav-panel").querySelectorAll("a");
  return Array.from(links, (link) => link.textContent);
}

function expectMobileNavTogglesAndDismisses(): void {
  const toggle = screen.getByTestId("mobile-nav-toggle");
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByTestId("mobile-nav-panel").textContent).toContain("Lectura actual");
  expect(screen.getByTestId("mobile-nav-panel").textContent).toContain("Lluvia prevista (7 días)");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByTestId("mobile-nav-panel")).toBeNull();
}

async function chooseCity(slug: string): Promise<void> {
  fireEvent.change(await screen.findByTestId("city-select"), { target: { value: slug } });
}

function readingByCityFetch(url: string): Response {
  const seriesId = Number(SERIES_ID_IN_URL.exec(url)?.[1]);
  const valorText = READING_BY_SERIES_ID.get(seriesId);
  if (valorText === undefined) {
    return new Response("[]", { status: 200 });
  }
  return new Response(rawSeries([rawObservation({ seriesId, valorText })]), { status: 200 });
}

function expectSingleBoardShowing(input: { heading: string; height: string }): void {
  expect(document.querySelectorAll(".river-columns")).toHaveLength(1);
  const heights = screen.getAllByTestId("river-height");
  expect(heights).toHaveLength(1);
  expect(heights[0]?.textContent).toContain(input.height);
  expect(screen.getAllByTestId("river-history")).toHaveLength(1);
  const titles = document.querySelectorAll("h1");
  expect(titles).toHaveLength(1);
  expect(titles[0]?.textContent).toBe(input.heading);
}

function keyWarnings(consoleError: MockInstance): string[] {
  return consoleError.mock.calls
    .map((args: unknown[]) => String(args[0]))
    .filter((message) => message.includes("same key"));
}
