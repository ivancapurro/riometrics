import {
  ERROR_MESSAGE_BAD_GATEWAY,
  ERROR_MESSAGE_DB_CONFIG,
  ERROR_MESSAGE_DB_UNAVAILABLE,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  ERROR_MESSAGE_NOT_SCHEDULE_RUN,
  SCHEDULE_EVENT_TYPE,
} from "../constants.js";
import { PrefecturaDbConfigError, PrefecturaDbError } from "../errors.js";
import { buildResponseHeaders } from "../http-headers.js";
import { fetchPrefecturaHtml } from "../prefectura-fetch.js";
import { defaultLogError, isUnexpectedRegion, resolveNeonStore } from "./handler-helpers.js";
import { createNeonIngestStore } from "./neon-store.js";
import { parsePrefecturaIngestHtml } from "./parse-ingest.js";
import type { PrefecturaIngestDeps, PrefecturaIngestRow } from "./types.js";

const INGEST_LOG_TAG = "prefectura_ingest_failed";

function jsonNoStore(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: buildResponseHeaders({ cacheControl: "no-store" }),
  });
}

function shortErrorReason(error: unknown): string {
  return error instanceof Error ? error.name : "UnknownError";
}

async function fetchAndParseRows(
  deps: PrefecturaIngestDeps,
  signal: AbortSignal,
): Promise<PrefecturaIngestRow[]> {
  const html = await fetchPrefecturaHtml(signal, {
    fetch: deps.fetch,
    url: deps.url,
    timeoutMs: deps.timeoutMs,
  });
  const now = (deps.now ?? (() => new Date()))();
  return parsePrefecturaIngestHtml(html, now);
}

function handlePersistError(
  error: unknown,
  logError: (tag: string, reason: string) => void,
): Response {
  const isConfigError = error instanceof PrefecturaDbConfigError;
  const reason = isConfigError
    ? "missing_db_config"
    : error instanceof PrefecturaDbError
      ? "db_write_failed"
      : shortErrorReason(error);
  logError(INGEST_LOG_TAG, reason);
  const message = isConfigError ? ERROR_MESSAGE_DB_CONFIG : ERROR_MESSAGE_DB_UNAVAILABLE;
  return jsonNoStore(500, { error: message });
}

async function persistRows(options: {
  deps: PrefecturaIngestDeps;
  rows: readonly PrefecturaIngestRow[];
  signal: AbortSignal;
  logError: (tag: string, reason: string) => void;
}): Promise<Response> {
  try {
    const store = resolveNeonStore({
      store: options.deps.store,
      env: options.deps.env,
      envVar: "PREFECTURA_DB_WRITE_URL",
      missingReason: "missing_write_url",
      signal: options.signal,
      createStore: createNeonIngestStore,
    });
    const { insertedCount } = await store.saveAndPrune(options.rows, options.signal);
    return jsonNoStore(200, { ok: true, parsedCount: options.rows.length, insertedCount });
  } catch (error) {
    return handlePersistError(error, options.logError);
  }
}

export function createPrefecturaIngestHandler(
  deps: PrefecturaIngestDeps = {},
): (request: Request) => Promise<Response> {
  const logError = deps.logError ?? defaultLogError;

  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") {
      return jsonNoStore(405, { error: ERROR_MESSAGE_METHOD_NOT_ALLOWED });
    }
    // Vercel says only its scheduler can reach a schedule/v1beta function. This check
    // keeps the ingest closed if that trigger is ever dropped from vercel.json.
    if (request.headers.get("ce-type") !== SCHEDULE_EVENT_TYPE) {
      logError(INGEST_LOG_TAG, "not_a_schedule_run");
      return jsonNoStore(400, { error: ERROR_MESSAGE_NOT_SCHEDULE_RUN });
    }
    if (isUnexpectedRegion(deps.region)) {
      logError(INGEST_LOG_TAG, "unexpected_region");
      return jsonNoStore(502, { error: ERROR_MESSAGE_BAD_GATEWAY });
    }
    try {
      const rows = await fetchAndParseRows(deps, request.signal);
      return await persistRows({ deps, rows, signal: request.signal, logError });
    } catch (error) {
      logError(INGEST_LOG_TAG, shortErrorReason(error));
      return jsonNoStore(502, { error: ERROR_MESSAGE_BAD_GATEWAY });
    }
  };
}
