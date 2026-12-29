import { artCalendarDate } from "./art-time";
import { findCity } from "./cities";
import {
  CITIES,
  FORECAST_ERROR_TEXT,
  FORECAST_EXPIRED_TEXT,
  FORECAST_NOT_PUBLISHED_TEXT,
  HISTORY_DEFAULT_PERIOD_DAYS,
  HISTORY_ERROR_TEXT,
  HISTORY_PERIOD_DAYS,
  type HistoryPeriodDays,
  INA_UNAVAILABLE_TEXT,
  PREFECTURA_UNAVAILABLE_TEXT,
} from "./constants";
import { currentReadingOf } from "./current-reading";
import { CitySnapshotUnavailableError } from "./errors";
import { buildForecastView, upcomingPoints } from "./forecast-view";
import { loadCitySnapshot } from "./load-city-snapshot";
import { loadPrefectura, type PrefecturaLoadResult } from "./load-prefectura";
import { loadRiverForecast } from "./load-river-forecast";
import { loadRiverHistory } from "./load-river-history";
import { isRecord } from "./prefectura";
import { unavailablePageView } from "./river-page-view";
import {
  type AnswerNotice,
  answerNotice,
  type CurrentHeightAnswer,
  currentHeightAnswer,
  forecastAnswer,
  type HistoryAnswer,
  historyAnswer,
  upstreamAnswer,
} from "./river-query-answers";
import type { City, FetchLike, RiverPageView } from "./types";
import {
  paraguayStationsFor,
  type UpstreamGaugeReading,
  upstreamStationsFor,
} from "./upstream-stations";

/** What the open page shows right now. Queries about its city answer from here. */
export type PageRiver = {
  city: City;
  view: RiverPageView;
  prefectura: PrefecturaLoadResult | { kind: "loading" };
};

export type SnapshotLoader = typeof loadCitySnapshot;

export type RiverQueryDeps = {
  readPage: () => PageRiver;
  fetch: FetchLike;
  now: () => Date;
  timeoutMs?: number;
  /** Reads the city's current height from the sources. By default, once for each query. */
  loadSnapshot?: SnapshotLoader;
};

/** A failure the model can read and correct. Thrown errors reach it without their message. */
export type QueryFailure = Partial<AnswerNotice> & {
  error: string;
  ciudades?: readonly string[];
};

export type RiverQuery = {
  name: string;
  title: string;
  description: string;
  inputSchema: Readonly<Record<string, unknown>>;
  run: (request: RiverQueryRequest) => Promise<object>;
};

export type RiverQueryRequest = {
  input: unknown;
  deps: RiverQueryDeps;
  signal?: AbortSignal;
};

type CityRequest = {
  city: City;
  deps: RiverQueryDeps;
  signal?: AbortSignal;
};

const UNKNOWN_CITY_TEXT = "Riometrics no tiene esa ciudad. Usá uno de estos valores.";
const UNKNOWN_PERIOD_TEXT = `«dias» tiene que ser uno de estos valores: ${HISTORY_PERIOD_DAYS.join(", ")}.`;
const COMBINING_MARKS = /\p{M}/gu;
const NON_SLUG_CHARACTERS = /[^a-z0-9]+/g;

const CITY_PROPERTY = {
  type: "string",
  enum: CITIES.map((city) => city.slug),
  description: "Ciudad a consultar. Sin este dato, responde por la ciudad de la página abierta.",
} as const;

const CITY_SCHEMA = {
  type: "object",
  properties: { ciudad: CITY_PROPERTY },
  additionalProperties: false,
} as const;

const HISTORY_SCHEMA = {
  type: "object",
  properties: {
    ciudad: CITY_PROPERTY,
    dias: {
      type: "integer",
      enum: HISTORY_PERIOD_DAYS,
      description: `Cuántos días hacia atrás. Sin este dato, ${HISTORY_DEFAULT_PERIOD_DAYS}.`,
    },
  },
  additionalProperties: false,
} as const;

export const CURRENT_HEIGHT_QUERY = "consultar_altura_actual";
/** The same runs as in RIVER_QUERIES, with their answers typed for the MCP card. */
export const queryCurrentHeight = withCity(answerCurrentHeight);
export const queryHistory = withCity(answerHistory);

/** Names and answer shapes are a public contract: see specs/020-webmcp/spec.md. */
export const RIVER_QUERIES: readonly RiverQuery[] = [
  {
    name: CURRENT_HEIGHT_QUERY,
    title: "Altura actual del río",
    description:
      "Da la última altura del río en una ciudad del Litoral argentino, en metros, con su fecha y hora de Argentina, la fuente (INA o Prefectura), los niveles de alerta y evacuación, el estado frente a esos niveles, cuánto varió y si el dato es viejo. Usala para saber cómo está el río hoy. Al responder, decí la fecha, la fuente y que no es una alerta oficial.",
    inputSchema: CITY_SCHEMA,
    run: queryCurrentHeight,
  },
  {
    name: "consultar_aguas_arriba",
    title: "Puertos aguas arriba",
    description:
      "Da la última lectura de Prefectura en los puertos río arriba de una ciudad, del más lejano al más cercano: altura en metros, si sube, baja o está quieto, cuánto varió y a qué hora. En Paso de la Patria y Corrientes suma los puertos del río Paraguay hasta la Isla del Cerrito, donde se junta con el Paraná. Usala para ver si viene más o menos agua. Al responder, decí la fecha y que no es una alerta oficial.",
    inputSchema: CITY_SCHEMA,
    run: withCity(answerUpstream),
  },
  {
    name: "consultar_historial_altura",
    title: "Historial de la altura",
    description:
      "Da la altura diaria del río en una ciudad durante los últimos 7, 30, 90 o 365 días, en metros, con el máximo, el mínimo y sus fechas. Usala para comparar con días anteriores o ver la evolución. Al responder, decí las fechas, la fuente y que no es una alerta oficial.",
    inputSchema: HISTORY_SCHEMA,
    run: queryHistory,
  },
  {
    name: "consultar_tendencia_ina",
    title: "Tendencia del INA",
    description:
      "Da la tendencia que publica el INA para los próximos días en una ciudad del Paraná o del Paraguay: altura mínima, media y máxima esperada por fecha, en metros, y cuándo se emitió. Usala para preguntas sobre los próximos días. Es una estimación del INA: al responder, decí el rango, la fecha de emisión y que no es una alerta oficial.",
    inputSchema: CITY_SCHEMA,
    run: withCity(answerForecast),
  },
];

function withCity<Answer extends object>(
  answer: (request: CityRequest, input: unknown) => Promise<Answer>,
): (request: RiverQueryRequest) => Promise<Answer | QueryFailure> {
  return async ({ input, deps, signal }) => {
    const city = requestedCity(input, deps.readPage().city);
    if (city === null) {
      return unknownCity();
    }
    return await answer({ city, deps, signal }, input);
  };
}

async function answerCurrentHeight(
  request: CityRequest,
): Promise<CurrentHeightAnswer | QueryFailure> {
  const view = await currentView(request);
  const answer =
    view.kind === "reading"
      ? currentHeightAnswer({ city: request.city, view, now: request.deps.now() })
      : null;
  return answer ?? failure(request.city, unreadableText(view));
}

async function answerUpstream(request: CityRequest): Promise<object> {
  const { city, deps } = request;
  const gauges = gaugesOf(await currentPrefectura(request));
  if (gauges === undefined) {
    return failure(city, PREFECTURA_UNAVAILABLE_TEXT);
  }
  const stations = upstreamStationsFor(city.slug, gauges);
  if (stations.length === 0) {
    return failure(city, PREFECTURA_UNAVAILABLE_TEXT);
  }
  return upstreamAnswer({
    city,
    stations,
    paraguayStations: paraguayStationsFor(city.slug, gauges),
    gauges,
    now: deps.now(),
  });
}

async function answerHistory(
  request: CityRequest,
  input: unknown,
): Promise<HistoryAnswer | QueryFailure> {
  const { city, deps } = request;
  const days = requestedPeriod(input);
  if (days === null) {
    return failure(city, UNKNOWN_PERIOD_TEXT);
  }
  const [history, view] = await Promise.all([
    loadRiverHistory({ ...loaderDeps(request), city }),
    currentView(request),
  ]);
  if (history.kind === "unavailable") {
    return failure(city, HISTORY_ERROR_TEXT);
  }
  return historyAnswer({
    city,
    days,
    readings: history.readings,
    current: currentReadingOf(view),
    now: deps.now(),
  });
}

async function answerForecast(request: CityRequest): Promise<object> {
  const { city, deps } = request;
  const loaded = await loadRiverForecast({ ...loaderDeps(request), city });
  if (loaded.kind === "none" || city.forecast === null) {
    return failure(city, FORECAST_NOT_PUBLISHED_TEXT);
  }
  if (loaded.kind === "unavailable") {
    return failure(city, FORECAST_ERROR_TEXT);
  }
  const now = deps.now();
  const view = buildForecastView({ run: loaded.run, now });
  if (view.kind === "none") {
    return failure(city, FORECAST_EXPIRED_TEXT);
  }
  return forecastAnswer({
    city,
    stationName: city.forecast.stationName,
    issuedDate: loaded.run.issuedDate,
    points: upcomingPoints(loaded.run, artCalendarDate(now)),
    staleWarning: view.staleWarning,
  });
}

/** The page's own view for its city, so a query never states another height than the page. */
async function currentView(request: CityRequest): Promise<RiverPageView> {
  const page = pageOf(request);
  if (page !== null && page.view.kind !== "loading") {
    return page.view;
  }
  return await loadView(request);
}

async function loadView(request: CityRequest): Promise<RiverPageView> {
  const loadSnapshot = request.deps.loadSnapshot ?? loadCitySnapshot;
  try {
    const snapshot = await loadSnapshot({
      ...loaderDeps(request),
      slug: request.city.slug,
      phase: "revalidate",
    });
    return snapshot.view;
  } catch (error) {
    if (error instanceof CitySnapshotUnavailableError) {
      return unavailablePageView();
    }
    throw error;
  }
}

async function currentPrefectura(request: CityRequest): Promise<PrefecturaLoadResult> {
  const page = pageOf(request);
  if (page !== null && page.prefectura.kind !== "loading") {
    return page.prefectura;
  }
  return await loadPrefectura({ ...loaderDeps(request), city: request.city });
}

function pageOf({ city, deps }: CityRequest): PageRiver | null {
  const page = deps.readPage();
  return page.city.slug === city.slug ? page : null;
}

function loaderDeps({ deps, signal }: CityRequest) {
  return { fetch: deps.fetch, now: deps.now, timeoutMs: deps.timeoutMs, signal };
}

function gaugesOf(
  loaded: PrefecturaLoadResult,
): Readonly<Record<string, UpstreamGaugeReading>> | undefined {
  return loaded.kind === "none" ? undefined : loaded.gauges;
}

function unreadableText(view: RiverPageView): string {
  return view.kind === "empty" ? view.emptyMessage : INA_UNAVAILABLE_TEXT;
}

/** Browsers do not enforce the schema, so every argument is checked here. */
function requestedCity(input: unknown, pageCity: City): City | null {
  const value = argument(input, "ciudad");
  if (value === undefined) {
    return pageCity;
  }
  return typeof value === "string" ? findCity(slugOf(value)) : null;
}

function requestedPeriod(input: unknown): HistoryPeriodDays | null {
  const value = argument(input, "dias");
  if (value === undefined) {
    return HISTORY_DEFAULT_PERIOD_DAYS;
  }
  return HISTORY_PERIOD_DAYS.find((days) => days === value) ?? null;
}

function argument(input: unknown, name: string): unknown {
  return isRecord(input) ? (input[name] ?? undefined) : undefined;
}

/** Accepts the name as a person writes it: "Santo Tomé" and "santo-tome" are the same city. */
function slugOf(text: string): string {
  return text
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .toLowerCase()
    .trim()
    .replace(NON_SLUG_CHARACTERS, "-");
}

function unknownCity(): QueryFailure {
  return { error: UNKNOWN_CITY_TEXT, ciudades: CITIES.map((city) => city.slug) };
}

function failure(city: City, error: string): QueryFailure {
  return { error, ...answerNotice(city) };
}
