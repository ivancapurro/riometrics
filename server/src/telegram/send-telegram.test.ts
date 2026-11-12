import { afterEach, describe, expect, test, vi } from "vitest";
import type { FetchLike } from "../types.js";
import { TelegramSendError } from "./errors.js";
import { sendTelegramMessage } from "./send-telegram.js";

const TOKEN = "999:telegram-bot-token";
const CHAT_ID = "-100123456";
const SIGNAL = new AbortController().signal;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("sendTelegramMessage", () => {
  test("logs only the HTTP status when Telegram rejects the message", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetchImpl: FetchLike = async () => new Response(`denied ${TOKEN}`, { status: 403 });

    await expect(
      sendTelegramMessage({
        fetch: fetchImpl,
        token: TOKEN,
        chatId: CHAT_ID,
        text: "hola",
        signal: SIGNAL,
      }),
    ).rejects.toBeInstanceOf(TelegramSendError);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("Telegram send failed with HTTP status", 403);
    expect(JSON.stringify(spy.mock.calls)).not.toContain(TOKEN);
    expect(JSON.stringify(spy.mock.calls)).not.toContain("api.telegram.org");
    expect(JSON.stringify(spy.mock.calls)).not.toContain("denied");
    expect(JSON.stringify(spy.mock.calls)).not.toContain(CHAT_ID);
  });

  test("logs no URL, request, or error object when the fetch throws", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetchImpl: FetchLike = async (input) => {
      throw new Error(`boom ${String(input)} chat ${CHAT_ID}`);
    };

    const failure = sendTelegramMessage({
      fetch: fetchImpl,
      token: TOKEN,
      chatId: CHAT_ID,
      text: "hola",
      signal: SIGNAL,
    });

    await expect(failure).rejects.toThrow("Telegram send failed");
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("Telegram send failed");
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain(TOKEN);
    expect(logged).not.toContain("api.telegram.org");
    expect(logged).not.toContain("sendMessage");
    expect(logged).not.toContain("boom");
    expect(logged).not.toContain(CHAT_ID);
  });
});
