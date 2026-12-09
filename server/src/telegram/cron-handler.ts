import { ERROR_MESSAGE_METHOD_NOT_ALLOWED } from "../constants.js";
import { fetchPasoReadings } from "../ina/fetch-paso.js";
import type { DailyReading } from "../ina/types.js";
import { parsePrefecturaPasoDailyReading } from "../parse-prefectura.js";
import { fetchPrefecturaHtml } from "../prefectura-fetch.js";
import type { FetchLike } from "../types.js";
import { createVercelBlobStateStore } from "./blob-state-store.js";
import { ERROR_ALERT_RUN_FAILED, ERROR_TELEGRAM_FAILED, ERROR_UNAUTHORIZED } from "./constants.js";
import { authorizeCron } from "./cron-auth.js";
import { AlertConfigError, TelegramSendError } from "./errors.js";
import { type RunTelegramDeps, runTelegramAlerts } from "./run-telegram-alerts.js";
import { sendTelegramMessage } from "./send-telegram.js";
import type { AlertStateStore } from "./types.js";

export type CronHandlerDeps = {
  cronSecret?: string;
  botToken?: string;
  chatId?: string;
  privateChatId?: string;
  store?: AlertStateStore;
  fetchIna?: (signal: AbortSignal) => Promise<readonly DailyReading[]>;
  fetchPrefectura?: (signal: AbortSignal) => Promise<DailyReading | null>;
  send?: (text: string, signal: AbortSignal) => Promise<void>;
  sendPrivate?: (text: string, signal: AbortSignal) => Promise<void>;
  now?: () => Date;
  fetch?: FetchLike;
  blobToken?: string;
};

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

export function createTelegramCronHandler(
  deps: CronHandlerDeps = {},
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "GET") {
      return methodNotAllowed();
    }
    if (
      !authorizeCron({
        authorization: request.headers.get("authorization"),
        secret: secretOf(deps),
      })
    ) {
      return jsonResponse(401, { error: ERROR_UNAUTHORIZED });
    }
    try {
      const result = await runTelegramAlerts(runDeps(deps, request.signal));
      return jsonResponse(200, { sent: result.sent });
    } catch (error) {
      return failureResponse(error);
    }
  };
}

function runDeps(deps: CronHandlerDeps, signal: AbortSignal): RunTelegramDeps {
  const store = deps.store ?? storeFromEnv(deps);
  const fetchIna =
    deps.fetchIna ?? ((nextSignal) => fetchPasoReadings(nextSignal, { fetch: deps.fetch }));
  const send = deps.send ?? senderFromEnv(deps);
  const sendPrivate = privateSenderFromEnv(deps);
  return {
    store,
    fetchIna,
    send,
    fetchPrefectura: prefecturaFetcherFromDeps(deps, sendPrivate),
    sendPrivate,
    now: deps.now ?? defaultNow,
    signal,
  };
}

function storeFromEnv(deps: CronHandlerDeps): AlertStateStore {
  const token = deps.blobToken ?? process.env.BLOB_READ_WRITE_TOKEN;
  if (token === undefined || token.length === 0) {
    throw new AlertConfigError("Blob token is not configured");
  }
  return createVercelBlobStateStore(token);
}

function senderFromEnv(
  deps: CronHandlerDeps,
): (text: string, signal: AbortSignal) => Promise<void> {
  const token = deps.botToken ?? process.env.TELEGRAM_BOT_TOKEN;
  const chatId = deps.chatId ?? process.env.TELEGRAM_CHANNEL_ID;
  if (token === undefined || token.length === 0 || chatId === undefined || chatId.length === 0) {
    throw new AlertConfigError("Telegram is not configured");
  }
  return telegramSender(deps, token, chatId);
}

function privateSenderFromEnv(
  deps: CronHandlerDeps,
): ((text: string, signal: AbortSignal) => Promise<void>) | undefined {
  if (deps.sendPrivate !== undefined) {
    return deps.sendPrivate;
  }
  const chatId = deps.privateChatId ?? process.env.TELEGRAM_PRIVATE_CHAT_ID;
  if (chatId === undefined || chatId.length === 0) {
    return undefined;
  }
  const token = deps.botToken ?? process.env.TELEGRAM_BOT_TOKEN;
  if (token === undefined || token.length === 0) {
    throw new AlertConfigError("Telegram is not configured");
  }
  return telegramSender(deps, token, chatId);
}

function prefecturaFetcherFromDeps(
  deps: CronHandlerDeps,
  sendPrivate: ((text: string, signal: AbortSignal) => Promise<void>) | undefined,
): ((signal: AbortSignal) => Promise<DailyReading | null>) | undefined {
  if (deps.fetchPrefectura !== undefined) {
    return deps.fetchPrefectura;
  }
  if (sendPrivate === undefined) {
    return undefined;
  }
  return async (nextSignal) => {
    const html = await fetchPrefecturaHtml(nextSignal, { fetch: deps.fetch });
    return parsePrefecturaPasoDailyReading(html);
  };
}

function telegramSender(
  deps: CronHandlerDeps,
  token: string,
  chatId: string,
): (text: string, signal: AbortSignal) => Promise<void> {
  return async (text, signal) => {
    await sendTelegramMessage({
      fetch: deps.fetch ?? globalThis.fetch,
      token,
      chatId,
      text,
      signal,
    });
  };
}

function secretOf(deps: CronHandlerDeps): string | undefined {
  if (deps.cronSecret !== undefined) {
    return deps.cronSecret;
  }
  return process.env.CRON_SECRET;
}

function failureResponse(error: unknown): Response {
  logFailureName(error);
  if (error instanceof AlertConfigError) {
    return jsonResponse(500, { error: ERROR_ALERT_RUN_FAILED });
  }
  if (error instanceof TelegramSendError) {
    return jsonResponse(502, { error: ERROR_TELEGRAM_FAILED });
  }
  return jsonResponse(502, { error: ERROR_ALERT_RUN_FAILED });
}

function logFailureName(error: unknown): void {
  if (error instanceof Error) {
    console.error(error.name);
  }
}

function methodNotAllowed(): Response {
  const headers = new Headers(JSON_HEADERS);
  headers.set("allow", "GET");
  return new Response(JSON.stringify({ error: ERROR_MESSAGE_METHOD_NOT_ALLOWED }), {
    status: 405,
    headers,
  });
}

function jsonResponse(status: number, body: { error: string } | { sent: number }): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function defaultNow(): Date {
  return new Date();
}
