import {
  CACHE_MAX_AGE_SECONDS,
  ERROR_MESSAGE_BAD_GATEWAY,
  ERROR_MESSAGE_METHOD_NOT_ALLOWED,
  EXPECTED_REGION,
} from "../src/constants.js";
import { buildResponseHeaders } from "../src/http-headers.js";
import { parsePrefecturaHtml } from "../src/parse-prefectura.js";
import { fetchPrefecturaHtml } from "../src/prefectura-fetch.js";
import type { PrefecturaHandlerDeps } from "../src/types.js";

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

export function createPrefecturaHandler(
  deps: PrefecturaHandlerDeps = {},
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

    const resolvedRegion = deps.region !== undefined ? deps.region : process.env.VERCEL_REGION;
    const currentRegion = resolvedRegion || undefined;
    // unset/empty = local dev; on Vercel any region other than gru1 returns 502 without fetching
    if (currentRegion !== undefined && currentRegion !== EXPECTED_REGION) {
      return buildJsonErrorResponse({
        status: 502,
        message: ERROR_MESSAGE_BAD_GATEWAY,
        origin,
      });
    }

    try {
      const html = await fetchPrefecturaHtml(request.signal, {
        fetch: deps.fetch,
        url: deps.url,
        timeoutMs: deps.timeoutMs,
      });
      const reading = parsePrefecturaHtml(html);
      return new Response(JSON.stringify(reading), {
        status: 200,
        headers: buildResponseHeaders({
          origin,
          cacheControl: `public, s-maxage=${CACHE_MAX_AGE_SECONDS}`,
        }),
      });
    } catch {
      return buildJsonErrorResponse({
        status: 502,
        message: ERROR_MESSAGE_BAD_GATEWAY,
        origin,
      });
    }
  };
}

const defaultHandler = createPrefecturaHandler();

export async function GET(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function POST(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function PUT(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export async function OPTIONS(request: Request): Promise<Response> {
  return await defaultHandler(request);
}

export default {
  async fetch(request: Request): Promise<Response> {
    return await defaultHandler(request);
  },
};
