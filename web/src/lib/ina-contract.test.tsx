import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import { memoryCityStore, requireCity } from "../test/builders";
import { INA_UNAVAILABLE_TEXT, STATUS_BELOW_TEXT } from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import { lastReadingStore } from "./last-reading";
import { loadRiverForecast } from "./load-river-forecast";
import { type LoadRiverPageDeps, loadRiverPage } from "./load-river-page";
import type { FetchLike, RiverContentView } from "./types";

type Json = Record<string, unknown>;

const OBSERVATIONS_CONCEPCION = "ina-observaciones-81.json";
const CALIBRADOS_PARANA = "ina-calibrados-29.json";
const CALIBRADOS_FORMOSA = "ina-calibrados-57.json";
const CENTRAL_RUN = "tabprono_central";
const PARAGUAY_RUN = "tabprono_paraguay";
const CONCEPCION_LAST_CM = 435;
const NOW_OBSERVATIONS = new Date("2026-11-03T18:00:00.000Z");
const NOW_FORECAST = new Date("2026-11-03T12:00:00.000Z");
const MISSING_VALUE_ROW = 0;

function fixtureText(name: string): string {
  return readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url), "utf8");
}

function bodyFetch(body: string): FetchLike {
  return async () => new Response(body, { status: 200 });
}

function observationDeps(body: string): LoadRiverPageDeps {
  return {
    city: requireCity("concepcion-del-uruguay"),
    fetch: bodyFetch(body),
    now: () => NOW_OBSERVATIONS,
    warn: () => undefined,
    lastReadings: lastReadingStore(() => memoryCityStore()),
  };
}

function observationsText(edit: (row: Json, index: number) => void = () => undefined): string {
  const rows = JSON.parse(fixtureText(OBSERVATIONS_CONCEPCION)) as Json[];
  rows.forEach(edit);
  return JSON.stringify(rows);
}

function calibradosText(
  name: string,
  run: string,
  edit: (series: Json[]) => void = () => undefined,
): string {
  const items = JSON.parse(fixtureText(name)) as Json[];
  const corrida = items.find((item) => item.nombre === run)?.corrida as Json;
  edit(corrida.series as Json[]);
  return JSON.stringify(items);
}

function renamedRunText(name: string, run: string): string {
  const items = JSON.parse(fixtureText(name)) as Json[];
  for (const item of items) {
    if (item.nombre === run) {
      item.nombre = "tabprono_otro";
    }
  }
  return JSON.stringify(items);
}

function renameKey(item: Json, from: string, to: string): void {
  item[to] = item[from];
  delete item[from];
}

function parana(edit?: (series: Json[]) => void): string {
  return calibradosText(CALIBRADOS_PARANA, CENTRAL_RUN, edit);
}

function formosa(edit?: (series: Json[]) => void): string {
  return calibradosText(CALIBRADOS_FORMOSA, PARAGUAY_RUN, edit);
}

function visibleText(view: RiverContentView): string {
  const html = renderToStaticMarkup(<RiverStatusPage view={view} onRetry={() => undefined} />);
  return html.replace(/<[^>]+>/g, " ");
}

describe("contrato con las respuestas reales del INA", () => {
  test("the Concepción del Uruguay series reads its latest height and status", async () => {
    const view = await loadRiverPage(observationDeps(fixtureText(OBSERVATIONS_CONCEPCION)));

    expect(view).toMatchObject({
      kind: "reading",
      heightLabel: formatHeightMeters(CONCEPCION_LAST_CM),
      status: { level: "below", label: STATUS_BELOW_TEXT },
    });
  });

  test("a city without a forecast publishes no INA trend and asks INA for nothing", async () => {
    let requests = 0;
    const result = await loadRiverForecast({
      city: requireCity("concepcion-del-uruguay"),
      fetch: async () => {
        requests += 1;
        return new Response("[]", { status: 200 });
      },
      now: () => NOW_FORECAST,
    });

    expect(result).toEqual({ kind: "none" });
    expect(requests).toBe(0);
  });

  test("the Paraná run is the 14 day central forecast: today, +7 and +14", async () => {
    const result = await loadRiverForecast({
      city: requireCity("parana"),
      fetch: bodyFetch(parana()),
      now: () => NOW_FORECAST,
    });

    expect(result).toEqual({
      kind: "ready",
      run: {
        issuedDate: "2026-11-03",
        points: [
          { date: "2026-11-03", lowerCm: 444, meanCm: 444, upperCm: 444 },
          { date: "2026-11-10", lowerCm: 420, meanCm: 456, upperCm: 480 },
          { date: "2026-11-17", lowerCm: 420, meanCm: 456, upperCm: 480 },
        ],
      },
    });
  });

  test("the Formosa run is the 8 day Paraguay forecast from the main series", async () => {
    const result = await loadRiverForecast({
      city: requireCity("formosa"),
      fetch: bodyFetch(formosa()),
      now: () => NOW_FORECAST,
    });

    expect(result.kind).toBe("ready");
    if (result.kind !== "ready") {
      return;
    }
    expect(result.run.issuedDate).toBe("2026-11-03");
    expect(result.run.points).toHaveLength(8);
    expect(result.run.points[0]).toEqual({
      date: "2026-11-04",
      lowerCm: 550,
      meanCm: 557,
      upperCm: 565,
    });
  });
});

describe("formato roto: no disponible, sin números", () => {
  test.each([
    ["the timestart is a number", observationsText((row) => (row.timestart = 1700000000000))],
    ["the valor field was renamed", observationsText((row) => renameKey(row, "valor", "value"))],
    ["series_id was renamed", observationsText((row) => renameKey(row, "series_id", "serie_id"))],
    ["the rows are wrapped in an object", JSON.stringify({ data: JSON.parse(observationsText()) })],
  ])("the observations series is INA no responde when %s", async (_label, body) => {
    const view = await loadRiverPage(observationDeps(body));

    expect(view.kind).toBe("unavailable");
    expect(visibleText(view)).toContain(INA_UNAVAILABLE_TEXT);
    expect(visibleText(view)).not.toMatch(/\d/);
  });

  test("a null valor in one row drops only that row and keeps the city readable", async () => {
    const body = observationsText((row, index) => {
      if (index === MISSING_VALUE_ROW) {
        row.valor = null;
      }
    });

    const view = await loadRiverPage(observationDeps(body));

    expect(view).toMatchObject({
      kind: "reading",
      heightLabel: formatHeightMeters(CONCEPCION_LAST_CM),
    });
  });

  test.each([
    [
      "the pronosticos field was renamed",
      parana((series) => {
        for (const item of series) {
          renameKey(item, "pronosticos", "valores");
        }
      }),
    ],
    [
      "the medio series is missing",
      parana((series) => series.splice(indexOfQualifier(series, "medio"), 1)),
    ],
    ["the central run has another name", renamedRunText(CALIBRADOS_PARANA, CENTRAL_RUN)],
  ])("the Paraná forecast is INA no responde when %s", async (_label, body) => {
    const result = await loadRiverForecast({
      city: requireCity("parana"),
      fetch: bodyFetch(body),
      now: () => NOW_FORECAST,
    });

    expect(result).toEqual({ kind: "unavailable" });
  });

  test("a Formosa value written with a comma is refused, not read as 557 or 5,57", async () => {
    const body = formosa((series) => {
      const main = series.find((item) => item.qualifier === "main") as Json;
      const first = (main.pronosticos as Json[])[0] as Json;
      first.valor = "5,57";
    });

    const result = await loadRiverForecast({
      city: requireCity("formosa"),
      fetch: bodyFetch(body),
      now: () => NOW_FORECAST,
    });

    expect(result).toEqual({ kind: "unavailable" });
  });
});

function indexOfQualifier(series: Json[], qualifier: string): number {
  return series.findIndex((item) => item.qualifier === qualifier);
}
