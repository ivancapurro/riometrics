import {
  ERROR_MESSAGE_BAD_GATEWAY,
  ERROR_MESSAGE_BAD_QUERY,
  ERROR_MESSAGE_DB_CONFIG,
  ERROR_MESSAGE_DB_UNAVAILABLE,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  HISTORY_ALLOWED_DAYS,
  HISTORY_CACHE_CONTROL,
  HISTORY_DEFAULT_DAYS,
  PREFECTURA_STATION_ALLOWLIST,
  SOURCE_ATTRIBUTION,
} from "../constants.js";
import { PrefecturaDbConfigError, PrefecturaDbError } from "../errors.js";
import { buildResponseHeaders } from "../http-headers.js";
import type { PrefecturaStationSpec } from "../types.js";
import { defaultLogError, isUnexpectedRegion, resolveNeonStore } from "./handler-helpers.js";
import { createNeonHistoryStore } from "./neon-store.js";
import type {
  PrefecturaHistoryDays,
  PrefecturaHistoryDeps,
  PrefecturaHistoryResponse,
} from "./types.js";

const HISTORY_LOG_TAG = "prefectura_history_failed";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

type ParsedHistoryQuery = {
  spec: PrefecturaStationSpec;
  days: PrefecturaHistoryDays;
};

function jsonResponse(
  status: number,
  body: unknown,
  options: { cacheControl: string; allowGetOnly?: boolean },
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildResponseHeaders(options),
  });
}

function parseDaysParam(raw: string | undefined): PrefecturaHistoryDays | null {
  if (raw === undefined) {
    return HISTORY_DEFAULT_DAYS;
  }
  if (!/^\d+$/.test(raw)) {
    return null;
  }
  const num = Number(raw);
  return HISTORY_ALLOWED_DAYS.includes(num as PrefecturaHistoryDays)
    ? (num as PrefecturaHistoryDays)
    : null;
}

function parseHistoryQuery(requestUrl: string): ParsedHistoryQuery | null {
  const url = new URL(requestUrl, "http://localhost");
  for (const key of url.searchParams.keys()) {
    if (key !== "station" && key !== "days") {
      return null;
    }
  }

  const stations = url.searchParams.getAll("station");
  const daysList = url.searchParams.getAll("days");
  if (stations.length !== 1 || daysList.length > 1) {
    return null;
  }

  const stationSlug = stations[0];
  const spec = stationSlug ? PREFECTURA_STATION_ALLOWLIST[stationSlug] : undefined;
  const days = parseDaysParam(daysList[0]);
  return spec && days !== null ? { spec, days } : null;
}

function validateHistoryRequest(options: {
  request: Request;
  deps: PrefecturaHistoryDeps;
  logError: (tag: string, reason: string) => void;
}): ParsedHistoryQuery | Response {
  const { request, deps, logError } = options;
  if (request.method !== "GET") {
    return jsonResponse(
      405,
      { error: ERROR_MESSAGE_METHOD_NOT_ALLOWED },
      { cacheControl: "no-store", allowGetOnly: true },
    );
  }
  const parsed = parseHistoryQuery(request.url);
  if (!parsed) {
    return jsonResponse(
      400,
      { error: ERROR_MESSAGE_BAD_QUERY },
      { cacheControl: "no-store" },
    );
  }
  if (isUnexpectedRegion(deps.region)) {
    logError(HISTORY_LOG_TAG, "unexpected_region");
    return jsonResponse(
      502,
      { error: ERROR_MESSAGE_BAD_GATEWAY },
      { cacheControl: "no-store" },
    );
  }
  return parsed;
}

function handleHistoryError(options: {
  error: unknown;
  logError: (tag: string, reason: string) => void;
}): Response {
  const { error, logError } = options;
  const isConfigError = error instanceof PrefecturaDbConfigError;
  const reason = isConfigError
    ? "missing_db_config"
    : error instanceof PrefecturaDbError
      ? "db_read_failed"
      : "unexpected_error";
  logError(HISTORY_LOG_TAG, reason);
  return jsonResponse(
    isConfigError ? 500 : 503,
    { error: isConfigError ? ERROR_MESSAGE_DB_CONFIG : ERROR_MESSAGE_DB_UNAVAILABLE },
    { cacheControl: "no-store" },
  );
}

async function fetchHistoryPayload(options: {
  parsed: ParsedHistoryQuery;
  deps: PrefecturaHistoryDeps;
  signal: AbortSignal;
}): Promise<PrefecturaHistoryResponse> {
  const { parsed, deps, signal } = options;
  const store = resolveNeonStore({
    store: deps.store,
    env: deps.env,
    envVar: "PREFECTURA_DB_READ_URL",
    missingReason: "missing_read_url",
    signal,
    createStore: createNeonHistoryStore,
  });
  const now = (deps.now ?? (() => new Date()))();
  const sinceIso = new Date(now.getTime() - parsed.days * MS_PER_DAY).toISOString();
  const readings = await store.readStationHistory(
    { stationSlug: parsed.spec.slug, sinceIso },
    signal,
  );
  return {
    station: parsed.spec.slug,
    prefectura_id: parsed.spec.prefecturaId,
    days: parsed.days,
    source: SOURCE_ATTRIBUTION,
    readings,
  };
}

export function createPrefecturaHistoryHandler(
  deps: PrefecturaHistoryDeps = {},
): (request: Request) => Promise<Response> {
  const logError = deps.logError ?? defaultLogError;

  return async (request: Request): Promise<Response> => {
    const validated = validateHistoryRequest({ request, deps, logError });
    if (validated instanceof Response) {
      return validated;
    }
    try {
      const payload = await fetchHistoryPayload({
        parsed: validated,
        deps,
        signal: request.signal,
      });
      return jsonResponse(200, payload, { cacheControl: HISTORY_CACHE_CONTROL });
    } catch (error) {
      return handleHistoryError({ error, logError });
    }
  };
}
