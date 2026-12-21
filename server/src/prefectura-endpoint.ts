import {
  CACHE_MAX_AGE_SECONDS,
  ERROR_MESSAGE_BAD_GATEWAY,
  ERROR_MESSAGE_BAD_REQUEST,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  EXPECTED_REGION,
} from "./constants.js";
import { buildResponseHeaders } from "./http-headers.js";
import { fetchPrefecturaHtml } from "./prefectura-fetch.js";
import type { PrefecturaHandlerDeps } from "./types.js";

type JsonErrorOptions = {
  status: number;
  message: string;
  allowGetOnly?: boolean;
};

function buildJsonErrorResponse(options: JsonErrorOptions): Response {
  return new Response(JSON.stringify({ error: options.message }), {
    status: options.status,
    headers: buildResponseHeaders({
      cacheControl: "no-store",
      allowGetOnly: options.allowGetOnly,
    }),
  });
}

function hasQueryString(url: string): boolean {
  return url.includes("?") || new URL(url, "http://localhost").search.length > 0;
}

export function createPrefecturaEndpoint<T>(
  parseHtml: (html: string) => T,
  deps: PrefecturaHandlerDeps = {},
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {

    if (request.method !== "GET") {
      return buildJsonErrorResponse({
        status: 405,
        message: ERROR_MESSAGE_METHOD_NOT_ALLOWED,
        allowGetOnly: true,
      });
    }

    if (hasQueryString(request.url)) {
      return buildJsonErrorResponse({
        status: 400,
        message: ERROR_MESSAGE_BAD_REQUEST,
      });
    }

    const resolvedRegion = deps.region !== undefined ? deps.region : process.env.VERCEL_REGION;
    const currentRegion = resolvedRegion || undefined;
    if (currentRegion !== undefined && currentRegion !== EXPECTED_REGION) {
      return buildJsonErrorResponse({
        status: 502,
        message: ERROR_MESSAGE_BAD_GATEWAY,
      });
    }

    try {
      const html = await fetchPrefecturaHtml(request.signal, {
        fetch: deps.fetch,
        url: deps.url,
        timeoutMs: deps.timeoutMs,
      });
      const data = parseHtml(html);
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: buildResponseHeaders({
          cacheControl: `public, s-maxage=${CACHE_MAX_AGE_SECONDS}`,
        }),
      });
    } catch {
      return buildJsonErrorResponse({
        status: 502,
        message: ERROR_MESSAGE_BAD_GATEWAY,
      });
    }
  };
}
