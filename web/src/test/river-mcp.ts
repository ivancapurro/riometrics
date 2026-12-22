import { INA_CALIBRADOS_PATH, PREFECTURA_API_PATH, PREFECTURA_SOURCE } from "../lib/constants";
import type { McpEndpoint } from "../lib/mcp/mcp-endpoint";
import { createRiverMcpEndpoint } from "../lib/mcp/river-mcp-endpoint";
import { isRecord } from "../lib/prefectura";
import type { FetchLike } from "../lib/types";
import { rawObservation, rawSeries, readNovember3ForecastFixture } from "./builders";

export const MCP_NOW = new Date("2026-11-03T15:00:00.000Z");
export const MCP_CITY = "paso-de-la-patria";
export const SECRET_BODY = "UPSTREAM_SECRET_SENTINEL";
const ENDPOINT_URL = "https://riometrics.info/mcp";
const LATEST_REVISION = "2026-07-28";

export type River = {
  endpoint: McpEndpoint;
  requested: string[];
  /** Work that the endpoint left for after its answer. */
  unfinished: Promise<unknown>[];
  /** Names of the errors that the endpoint reported. */
  failures: string[];
  advance: (ms: number) => void;
};

type Respond = (
  url: string,
  signal: AbortSignal | null | undefined,
) => Response | Promise<Response>;

export function river(respond: Respond = answerFromSources): River {
  const requested: string[] = [];
  const failures: string[] = [];
  const unfinished: Promise<unknown>[] = [];
  let nowMs = MCP_NOW.getTime();
  const fetch: FetchLike = async (url, init) => {
    requested.push(url);
    return await respond(url, init.signal);
  };
  const endpoint = createRiverMcpEndpoint({
    fetch,
    now: () => new Date(nowMs),
    reportFailure: (errorName) => {
      failures.push(errorName);
    },
    finishLater: (work) => {
      unfinished.push(work);
    },
  });
  return {
    endpoint,
    requested,
    failures,
    unfinished,
    advance: (ms) => {
      nowMs += ms;
    },
  };
}

export function answerFromSources(url: string): Response {
  if (url.endsWith(PREFECTURA_API_PATH)) {
    return new Response(prefecturaBody());
  }
  if (url.includes(INA_CALIBRADOS_PATH)) {
    return new Response(readNovember3ForecastFixture());
  }
  return new Response(
    rawSeries([
      rawObservation({ timestart: "2026-11-02T03:00:00.000Z", valorText: "7.35" }),
      rawObservation({ timestart: "2026-11-03T03:00:00.000Z", valorText: "7.27" }),
    ]),
  );
}

function prefecturaBody(): string {
  return JSON.stringify({
    source: PREFECTURA_SOURCE,
    stations: {
      [MCP_CITY]: {
        height_m: 7.31,
        observed_at_art: "2026-11-03T11:00:00-03:00",
        prefectura_id: "120",
      },
    },
    gauges: {
      itati: {
        height_m: 7.6,
        estado: "BAJA",
        variation_m: -0.03,
        observed_at_art: "2026-11-03T11:00:00-03:00",
      },
    },
  });
}

export function sourcesDown(): Response {
  return new Response(SECRET_BODY, { status: 503 });
}

export type Message = { method: string; params?: Record<string, unknown> };

export function earlierRequest(message: Message, headers: Record<string, string> = {}): Request {
  return new Request(ENDPOINT_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...message }),
  });
}

/** The 2026-07-28 revision has no handshake: each request carries its version and client. */
export function latestRequest(message: Message, name?: string): Request {
  const meta = {
    "io.modelcontextprotocol/protocolVersion": LATEST_REVISION,
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
    "io.modelcontextprotocol/clientCapabilities": {},
  };
  return earlierRequest(
    { method: message.method, params: { ...message.params, _meta: meta } },
    {
      "mcp-protocol-version": LATEST_REVISION,
      "mcp-method": message.method,
      ...(name === undefined ? {} : { "mcp-name": name }),
    },
  );
}

export async function resultOf(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  const json = response.headers.get("content-type")?.includes("text/event-stream")
    ? eventData(text)
    : text;
  const message: unknown = JSON.parse(json);
  if (!isRecord(message) || !isRecord(message.result)) {
    throw new Error(`Expected a JSON-RPC result, got ${json}`);
  }
  return message.result;
}

function eventData(events: string): string {
  const line = events.split("\n").find((entry) => entry.startsWith("data: "));
  if (line === undefined) {
    throw new Error(`Expected an event with data, got ${events}`);
  }
  return line.slice("data: ".length);
}
