import type { FetchLike } from "../types.js";
import { TELEGRAM_TIMEOUT_MS } from "./constants.js";
import { TelegramSendError } from "./errors.js";

const TELEGRAM_API_ORIGIN = "https://api.telegram.org";

export type StatusLogger = (status: number | undefined) => void;

export type SendTelegramInput = {
  fetch: FetchLike;
  token: string;
  chatId: string;
  text: string;
  signal: AbortSignal;
  logStatus?: StatusLogger;
};

export async function sendTelegramMessage(input: SendTelegramInput): Promise<void> {
  try {
    await postMessage(input);
  } catch (error) {
    if (error instanceof TelegramSendError) {
      throw error;
    }
    logStatus(input, undefined);
    throw new TelegramSendError(undefined);
  }
}

export function logTelegramHttpStatus(status: number | undefined): void {
  if (status === undefined) {
    console.error("Telegram send failed");
    return;
  }
  console.error("Telegram send failed with HTTP status", status);
}

async function postMessage(input: SendTelegramInput): Promise<void> {
  const response = await input.fetch(sendUrl(input.token), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ chat_id: input.chatId, text: input.text }),
    signal: AbortSignal.any([input.signal, AbortSignal.timeout(TELEGRAM_TIMEOUT_MS)]),
  });
  await response.body?.cancel().catch(() => undefined);
  if (!response.ok) {
    logStatus(input, response.status);
    throw new TelegramSendError(response.status);
  }
}

function sendUrl(token: string): string {
  return `${TELEGRAM_API_ORIGIN}/bot${token}/sendMessage`;
}

function logStatus(input: SendTelegramInput, status: number | undefined): void {
  const log = input.logStatus ?? logTelegramHttpStatus;
  log(status);
}
