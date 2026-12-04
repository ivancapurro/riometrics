import {
  ERROR_MESSAGE_BAD_REQUEST,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  EXPECTED_REGION,
} from "./constants.js";
import { buildResponseHeaders } from "./http-headers.js";
import {
  INA_STATIONS_CACHE_MAX_AGE_SECONDS,
  INA_STATIONS_ERROR_BAD_GATEWAY,
  INA_STATIONS_GEOJSON_URL,
} from "./ina-stations-constants.js";
import { buildInaObservationsUrl, fetchInaText } from "./ina-stations-fetch.js";
import type { InaStationsHandlerDeps } from "./ina-stations-types.js";
import {
  assembleInaStationsResponse,
  type InaStationObservationSummary,
  parseInaObservationsWithTrend,
  parseInaStationsGeoJson,
} from "./parse-ina-stations.js";

type JsonErrorOptions = {
  status: number;
  message: string;
  origin: string | null;
  allowGetOnly?: boolean;
};

function buildJsonErrorResponse(options: JsonErrorOptions): Response {
  return new Response(JSON.stringify({ error: options.message }), {
    status: options.status,
    headers: buildResponseHeaders({
      origin: options.origin,
      cacheControl: "no-store",
      allowGetOnly: options.allowGetOnly,
    }),
  });
}

function hasQueryString(url: string): boolean {
  return url.includes("?") || new URL(url, "http://localhost").search.length > 0;
}

function isWrongRegion(regionOverride: string | undefined): boolean {
  const current = (regionOverride ?? process.env.VERCEL_REGION) || undefined;
  return current !== undefined && current !== EXPECTED_REGION;
}

async function fetchLatestObservations(
  requestSignal: AbortSignal,
  now: Date,
  deps: InaStationsHandlerDeps,
): Promise<Map<number, InaStationObservationSummary> | null> {
  const obsUrl = deps.observationsUrl ?? buildInaObservationsUrl(now);
  try {
    const obsText = await fetchInaText(obsUrl, requestSignal, {
      fetch: deps.fetch,
      timeoutMs: deps.timeoutMs,
    });
    return parseInaObservationsWithTrend(obsText, now);
  } catch {
    return null;
  }
}

export function createInaStationsEndpoint(
  deps: InaStationsHandlerDeps = {},
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get("origin");
    if (request.method !== "GET") {
      return buildJsonErrorResponse({
        status: 405,
        message: ERROR_MESSAGE_METHOD_NOT_ALLOWED,
        origin,
        allowGetOnly: true,
      });
    }
    if (hasQueryString(request.url)) {
      return buildJsonErrorResponse({ status: 400, message: ERROR_MESSAGE_BAD_REQUEST, origin });
    }
    if (isWrongRegion(deps.region)) {
      return buildJsonErrorResponse({
        status: 502,
        message: INA_STATIONS_ERROR_BAD_GATEWAY,
        origin,
      });
    }

    const now = (deps.now ?? (() => new Date()))();
    const geojsonUrl = deps.geojsonUrl ?? INA_STATIONS_GEOJSON_URL;

    try {
      // Observations never reject (they degrade to null), so starting them first runs both upstream calls in parallel.
      const latestPromise = fetchLatestObservations(request.signal, now, deps);
      const geoText = await fetchInaText(geojsonUrl, request.signal, {
        fetch: deps.fetch,
        timeoutMs: deps.timeoutMs,
      });
      const geoById = parseInaStationsGeoJson(geoText);
      const latestById = await latestPromise;
      const body = assembleInaStationsResponse(geoById, latestById);
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: buildResponseHeaders({
          origin,
          cacheControl: `public, s-maxage=${INA_STATIONS_CACHE_MAX_AGE_SECONDS}`,
        }),
      });
    } catch {
      return buildJsonErrorResponse({
        status: 502,
        message: INA_STATIONS_ERROR_BAD_GATEWAY,
        origin,
      });
    }
  };
}
