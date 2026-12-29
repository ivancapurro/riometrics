import { describe, expect, test } from "vitest";

import {
  rawObservation,
  rawSeries,
  readNovember3ForecastFixture,
  requireCity,
} from "../test/builders";
import {
  CITIES,
  FORECAST_NOT_PUBLISHED_TEXT,
  HISTORY_PERIOD_DAYS,
  INA_CALIBRADOS_PATH,
  INA_UNAVAILABLE_TEXT,
  PREFECTURA_API_PATH,
  PREFECTURA_SOURCE,
  PREFECTURA_UNAVAILABLE_TEXT,
  STATUS_ALERT_TEXT,
  STATUS_EVACUATION_TEXT,
} from "./constants";
import type { PrefecturaReading } from "./prefectura";
import {
  buildPrefecturaPageView,
  lastKnownPageView,
  loadingPageView,
  unavailablePageView,
} from "./river-page-view";
import { type PageRiver, RIVER_QUERIES, type RiverQueryDeps } from "./river-queries";
import type { RiverPageView } from "./types";

const PASO = requireCity("paso-de-la-patria");
const NOW = new Date("2026-11-03T15:00:00.000Z");
const TWO_DAYS_LATER = new Date("2026-11-05T15:00:00.000Z");
const INA_NAME = "INA (Inst. Nacional del Agua)";
const NOTICE =
  "No es una alerta oficial. Ante una emergencia, seguí las indicaciones de Defensa Civil y de tu Municipio.";
const CURRENT_HEIGHT = "consultar_altura_actual";
const UPSTREAM = "consultar_aguas_arriba";
const HISTORY = "consultar_historial_altura";
const FORECAST = "consultar_tendencia_ina";

type QueryCall = {
  input?: unknown;
  page?: Partial<PageRiver>;
  now?: Date;
  bodies?: Partial<Bodies>;
};

type Bodies = {
  ina: string | null;
  prefectura: string | null;
  forecast: string | null;
};

describe("the catalog", () => {
  test("offers four queries under the names the spec publishes", () => {
    expect(RIVER_QUERIES.map((query) => query.name)).toEqual([
      CURRENT_HEIGHT,
      UPSTREAM,
      HISTORY,
      FORECAST,
    ]);
  });

  test("lists every city and period of the page in the schemas", () => {
    const history = queryNamed(HISTORY);

    expect(history.inputSchema).toMatchObject({
      properties: {
        ciudad: { enum: CITIES.map((city) => city.slug) },
        dias: { enum: HISTORY_PERIOD_DAYS },
      },
      additionalProperties: false,
    });
  });

  test("asks the model to say that every answer is not an official alert", () => {
    for (const query of RIVER_QUERIES) {
      expect(query.description).toContain("no es una alerta oficial");
    }
  });
});

describe("the current height", () => {
  test("is the one on the page, with source, ART hour, levels, status and notice", async () => {
    const { answer, requested } = await ask(CURRENT_HEIGHT, {
      page: { view: prefecturaView({ centimeters: 861 }) },
    });

    expect(answer).toEqual({
      ciudad: "Paso de la Patria",
      rio: "Río Paraná",
      provincia: "Corrientes",
      nivel_alerta_m: 6.5,
      nivel_evacuacion_m: 7,
      altura_m: 8.61,
      estado: STATUS_EVACUATION_TEXT,
      fecha: "2026-11-03",
      hora_art: "09:00",
      fuente: PREFECTURA_SOURCE,
      dato_viejo: false,
      variacion_ina: "Subió 3 cm desde el 02/11",
      variacion_prefectura: "Baja 0,02 m en 3 h",
      aviso_dato_viejo: null,
      aviso: NOTICE,
      pagina: "https://riometrics.info/ciudad/paso-de-la-patria",
    });
    expect(requested).toEqual([]);
  });

  test("turns stale while the page stays open", async () => {
    const { answer } = await ask(CURRENT_HEIGHT, {
      page: { view: prefecturaView() },
      now: TWO_DAYS_LATER,
    });

    expect(answer).toMatchObject({
      dato_viejo: true,
      aviso_dato_viejo:
        "Dato viejo: el INA no publicó la lectura de hoy, la altura real puede ser otra.",
    });
  });

  test("loads another city with the rule of its page", async () => {
    const { answer } = await ask(CURRENT_HEIGHT, {
      input: { ciudad: "goya" },
      page: { view: prefecturaView() },
      bodies: { ina: inaBody("goya", "5.31"), prefectura: null },
    });

    expect(answer).toMatchObject({
      ciudad: "Goya",
      altura_m: 5.31,
      estado: STATUS_ALERT_TEXT,
      fecha: "2026-11-03",
      hora_art: null,
      fuente: INA_NAME,
    });
  });

  test("loads the page's city while the page is still loading", async () => {
    const { answer } = await ask(CURRENT_HEIGHT, {
      bodies: { ina: inaBody(PASO.slug, "7.40"), prefectura: null },
    });

    expect(answer).toMatchObject({ altura_m: 7.4, fuente: INA_NAME });
  });

  test("never presents a height remembered from an earlier visit as current", async () => {
    const remembered = lastKnownPageView(
      { centimeters: 777, calendarDate: "2026-11-01", levels: PASO.levels },
      PASO.slug,
      NOW,
    );

    const { answer } = await ask(CURRENT_HEIGHT, { page: { view: remembered } });

    expect(answer).toMatchObject({ error: INA_UNAVAILABLE_TEXT, aviso: NOTICE });
    expect(answer).not.toHaveProperty("altura_m");
  });

  test.each([
    ["the page has no reading", { page: { view: unavailablePageView() } }],
    ["both sources fail for another city", { input: { ciudad: "goya" } }],
  ])("says why there is no height when %s", async (_label, call: QueryCall) => {
    const { answer } = await ask(CURRENT_HEIGHT, call);

    expect(answer).toMatchObject({ error: INA_UNAVAILABLE_TEXT, aviso: NOTICE });
  });
});

describe("the city argument", () => {
  test.each(["Santo Tomé", "santo-tome", " SANTO TOME "])("accepts %j", async (ciudad) => {
    const { answer } = await ask(CURRENT_HEIGHT, {
      input: { ciudad },
      bodies: { ina: inaBody("santo-tome", "4.00") },
    });

    expect(answer).toMatchObject({ ciudad: "Santo Tomé" });
  });

  test.each(["Posadas", "", 18])("answers %j with the cities it does have", async (ciudad) => {
    const { answer, requested } = await ask(CURRENT_HEIGHT, { input: { ciudad } });

    expect(answer).toMatchObject({ ciudades: CITIES.map((city) => city.slug) });
    expect(requested).toEqual([]);
  });
});

describe("the ports upstream", () => {
  test("are the page's own, farthest first, with numbers instead of labels", async () => {
    const { answer, requested } = await ask(UPSTREAM, {
      page: { prefectura: loadedGauges() },
    });

    expect(answer).toMatchObject({
      fuente: PREFECTURA_SOURCE,
      aviso: NOTICE,
      puertos: [
        {
          puerto: "Iguazú",
          altura_m: null,
          movimiento: "quieto",
          variacion_m: null,
          fecha: null,
          hora_art: null,
          dato_viejo: null,
        },
        {
          puerto: "Itatí",
          altura_m: 8.97,
          movimiento: "baja",
          variacion_m: -0.03,
          fecha: "2026-11-03",
          hora_art: "00:00",
          dato_viejo: false,
        },
      ],
    });
    expect(requested).toEqual([]);
  });

  test("come with the Paraguay ports next to the confluence", async () => {
    const { answer } = await ask(UPSTREAM, { page: { prefectura: loadedGauges() } });

    expect(answer).toMatchObject({
      puertos_rio_paraguay: [{ puerto: "Isla del Cerrito", altura_m: 8.4, movimiento: "sube" }],
      nota_rio_paraguay: "Se junta con el Paraná en la Isla del Cerrito.",
    });
  });

  test("come without Paraguay ports away from the confluence", async () => {
    const { answer } = await ask(UPSTREAM, {
      page: { city: requireCity("goya"), prefectura: loadedGauges() },
    });

    expect(answer).toMatchObject({ puertos_rio_paraguay: [], nota_rio_paraguay: null });
  });

  test("say so when Prefectura does not answer", async () => {
    const { answer } = await ask(UPSTREAM, { input: { ciudad: "goya" } });

    expect(answer).toMatchObject({ error: PREFECTURA_UNAVAILABLE_TEXT });
  });
});

describe("the history", () => {
  test("ends with the page's current reading and names both sources", async () => {
    const { answer } = await ask(HISTORY, {
      input: { dias: 7 },
      page: { view: prefecturaView({ centimeters: 861 }) },
      bodies: { ina: pasoSeries() },
    });

    expect(answer).toMatchObject({
      dias: 7,
      desde: "2026-10-28",
      hasta: "2026-11-03",
      maximo: { fecha: "2026-11-03", altura_m: 8.61 },
      minimo: { fecha: "2026-11-01", altura_m: 8.5 },
      faltan_dias: false,
      lectura_actual: { altura_m: 8.61, fuente: PREFECTURA_SOURCE, dato_viejo: false },
      fuente: `${INA_NAME}; última lectura: ${PREFECTURA_SOURCE}`,
      lecturas: [
        { fecha: "2026-11-01", altura_m: 8.5 },
        { fecha: "2026-11-02", altura_m: 8.55 },
        { fecha: "2026-11-03", altura_m: 8.61 },
      ],
    });
  });

  test("covers 30 days when the model gives no period", async () => {
    const { answer } = await ask(HISTORY, {
      page: { view: prefecturaView() },
      bodies: { ina: pasoSeries() },
    });

    expect(answer).toMatchObject({ dias: 30 });
  });

  test("rejects a period the page does not offer, without asking the INA", async () => {
    const { answer, requested } = await ask(HISTORY, { input: { dias: 8 } });

    expect(answer).toMatchObject({
      error: "«dias» tiene que ser uno de estos valores: 7, 30, 90, 365.",
    });
    expect(requested).toEqual([]);
  });
});

describe("the INA trend", () => {
  test("gives the range by date, the issue date and whose scale it is", async () => {
    const { answer } = await ask(FORECAST, {
      bodies: { forecast: readNovember3ForecastFixture() },
    });

    expect(answer).toMatchObject({
      ciudad: "Paso de la Patria",
      escala: "Corrientes",
      emitida: "2026-11-03",
      aviso_tendencia_vieja: null,
      nota_escala: expect.stringContaining("no de Paso de la Patria"),
      fuente: INA_NAME,
      aviso: NOTICE,
    });
    expect(answer).toHaveProperty("puntos.1", {
      fecha: "2026-11-10",
      minimo_m: 6.3,
      medio_m: 6.74,
      maximo_m: 7.1,
    });
  });

  test("says when the INA publishes none for the city", async () => {
    const { answer, requested } = await ask(FORECAST, { input: { ciudad: "concordia" } });

    expect(answer).toMatchObject({ error: FORECAST_NOT_PUBLISHED_TEXT });
    expect(requested).toEqual([]);
  });
});

test("an agent that cancels stops the request", async () => {
  const controller = new AbortController();
  controller.abort(new DOMException("cancelled", "AbortError"));
  const { deps } = queryDeps({});

  await expect(
    queryNamed(CURRENT_HEIGHT).run({ input: {}, deps, signal: controller.signal }),
  ).rejects.toThrow("cancelled");
});

async function ask(
  name: string,
  call: QueryCall,
): Promise<{ answer: unknown; requested: string[] }> {
  const { deps, requested } = queryDeps(call);
  const answer = await queryNamed(name).run({ input: call.input ?? {}, deps });
  return { answer, requested };
}

function queryNamed(name: string) {
  const query = RIVER_QUERIES.find((candidate) => candidate.name === name);
  if (query === undefined) {
    throw new Error(`No query named ${name}`);
  }
  return query;
}

function queryDeps(call: QueryCall): { deps: RiverQueryDeps; requested: string[] } {
  const requested: string[] = [];
  const page: PageRiver = {
    city: PASO,
    view: loadingPageView(),
    prefectura: { kind: "loading" },
    ...call.page,
  };
  return {
    requested,
    deps: {
      readPage: () => page,
      now: () => call.now ?? NOW,
      fetch: async (url) => {
        requested.push(url);
        const body = bodyFor(url, call.bodies ?? {});
        return body === null ? new Response(null, { status: 503 }) : new Response(body);
      },
    },
  };
}

function bodyFor(url: string, bodies: Partial<Bodies>): string | null {
  if (url.includes(PREFECTURA_API_PATH)) {
    return bodies.prefectura ?? null;
  }
  if (url.includes(INA_CALIBRADOS_PATH)) {
    return bodies.forecast ?? null;
  }
  return bodies.ina ?? null;
}

function prefecturaView(overrides: Partial<PrefecturaReading> = {}): RiverPageView {
  return buildPrefecturaPageView({
    reading: {
      centimeters: 750,
      observedAt: new Date("2026-11-03T12:00:00.000Z"),
      source: PREFECTURA_SOURCE,
      trend: { variationCm: -2, periodHours: 3 },
      ...overrides,
    },
    city: PASO,
    now: NOW,
    inaTrendLine: "Subió 3\u00A0cm desde el 02/11",
  });
}

function loadedGauges(): PageRiver["prefectura"] {
  return {
    kind: "unavailable",
    line: PREFECTURA_UNAVAILABLE_TEXT,
    gauges: {
      itati: {
        heightM: 8.97,
        estado: "BAJA",
        variationM: -0.03,
        observedAt: new Date("2026-11-03T03:00:00.000Z"),
      },
      iguazu: { heightM: null, estado: "ESTACIONARIO", variationM: null, observedAt: null },
      "isla-del-cerrito": {
        heightM: 8.4,
        estado: "CRECE",
        variationM: 0.05,
        observedAt: new Date("2026-11-03T03:00:00.000Z"),
      },
    },
  };
}

function inaBody(slug: string, valorText: string): string {
  const { seriesId } = requireCity(slug);
  return rawSeries([
    rawObservation({ seriesId, valorText, timestart: "2026-11-03T03:00:00.000Z" }),
  ]);
}

function pasoSeries(): string {
  return rawSeries([
    rawObservation({ valorText: "8.50", timestart: "2026-11-01T03:00:00.000Z" }),
    rawObservation({ valorText: "8.55", timestart: "2026-11-02T03:00:00.000Z" }),
    rawObservation({ valorText: "8.58", timestart: "2026-11-03T03:00:00.000Z" }),
  ]);
}
