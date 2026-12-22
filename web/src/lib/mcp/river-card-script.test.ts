// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, test } from "vitest";

import { heightAnswer, historyAnswerFactory } from "../../test/river-answers";
import { buildRiverCard } from "./river-card";

const SCRIPT = readFileSync(join(process.cwd(), "src/lib/mcp/card/card.js"), "utf8");
const INITIALIZE_ID = 1;

type Message = Record<string, unknown>;
type Listener = (event: { source: unknown; data: unknown }) => void;

type Chat = {
  sent: Message[];
  deliver: (message: Message, source?: unknown) => void;
};

/** The chat that frames the card: it gets the card's messages and sends its own. */
function openCard(): Chat {
  const sent: Message[] = [];
  const listeners: Listener[] = [];
  const parent = { postMessage: (message: Message) => sent.push(message) };
  const cardWindow = {
    parent,
    innerWidth: 360,
    addEventListener: (_type: string, listener: Listener) => listeners.push(listener),
  };
  runInNewContext(SCRIPT, { window: cardWindow, document, ResizeObserver: IdleResizeObserver });
  return {
    sent,
    deliver: (message, source = parent) => {
      for (const listener of listeners) {
        listener({ source, data: { jsonrpc: "2.0", ...message } });
      }
    },
  };
}

class IdleResizeObserver {
  observe(): void {}
}

function cardElement(): HTMLElement {
  const element = document.getElementById("tarjeta");
  if (element === null) {
    throw new Error("Expected the card in the document");
  }
  return element;
}

function toolResult(structuredContent: object): Message {
  return { method: "ui/notifications/tool-result", params: { structuredContent } };
}

function answerWithTarjeta(ciudad = "Paso de la Patria") {
  const height = heightAnswer({ ciudad });
  return { ...height, tarjeta: buildRiverCard({ height, history: historyAnswerFactory() }) };
}

beforeEach(() => {
  document.title = "Riometrics";
  document.documentElement.removeAttribute("style");
  document.body.innerHTML = '<main id="tarjeta" aria-busy="true"><p>Cargando</p></main>';
});

describe("the handshake", () => {
  test("starts with the card's name and capabilities", () => {
    const { sent } = openCard();

    expect(sent).toMatchObject([
      {
        jsonrpc: "2.0",
        id: INITIALIZE_ID,
        method: "ui/initialize",
        params: { protocolVersion: "2026-01-26", appInfo: {}, appCapabilities: {} },
      },
    ]);
  });

  test.each([
    { outcome: "a result", reply: { result: { hostContext: { theme: "dark" } } } },
    { outcome: "an error", reply: { error: { code: -32603, message: "no" } } },
  ])("tells the chat it is ready after $outcome", ({ reply }) => {
    const { sent, deliver } = openCard();

    deliver({ id: INITIALIZE_ID, ...reply });

    expect(sent.map((message) => message.method)).toContain("ui/notifications/initialized");
  });

  test("follows the chat's theme, also when it changes", () => {
    const { deliver } = openCard();

    deliver({ id: INITIALIZE_ID, result: { hostContext: { theme: "dark" } } });
    const first = document.documentElement.style.colorScheme;
    deliver({ method: "ui/notifications/host-context-changed", params: { theme: "light" } });

    expect([first, document.documentElement.style.colorScheme]).toEqual(["dark", "light"]);
  });

  test("answers the chat before it is taken down", () => {
    const { sent, deliver } = openCard();

    deliver({ id: 9, method: "ui/resource-teardown", params: {} });

    expect(sent.at(-1)).toEqual({ jsonrpc: "2.0", id: 9, result: {} });
  });
});

describe("the answer", () => {
  test("shows the height, status, movement, reading, notice and chart", () => {
    const { deliver } = openCard();
    const answer = answerWithTarjeta();

    deliver(toolResult(answer));

    const shown = cardElement();
    expect(shown.getAttribute("aria-busy")).toBe("false");
    expect(shown.querySelector(".card-height")?.textContent).toBe(answer.tarjeta.altura);
    expect(shown.querySelector(".card-status")?.getAttribute("data-level")).toBe("evacuation");
    for (const text of [
      "▲ Crece 0,02 m en 3 h (Prefectura)",
      answer.tarjeta.lectura,
      answer.aviso,
    ]) {
      expect(shown.textContent).toContain(text);
    }
    expect(shown.querySelector("svg")?.getAttribute("aria-label")).toContain("Últimos 30");
    expect(shown.querySelectorAll(".chart-line")).toHaveLength(1);
  });

  test("puts markup from the answer on the card as plain text", () => {
    const { deliver } = openCard();
    const markup = '<img src="x" onerror="alert(1)">';

    deliver(toolResult(answerWithTarjeta(markup)));

    expect(cardElement().querySelector(".card-city")?.textContent).toBe(markup);
    expect(cardElement().querySelector("img")).toBeNull();
  });

  test("shows the error and the notice, and no height, when there is no data", () => {
    const { deliver } = openCard();

    deliver(toolResult({ error: "INA no responde.", aviso: "No es una alerta oficial." }));

    expect(cardElement().textContent).toBe("INA no responde.No es una alerta oficial.");
  });

  test("sends the reader to the chat's text when the card could not be built", () => {
    const { deliver } = openCard();

    deliver(toolResult({ ...heightAnswer(), tarjeta: null }));

    expect(cardElement().textContent).toContain("El dato está en la respuesta del chat.");
  });

  test("ignores messages that do not come from the chat", () => {
    const { deliver } = openCard();

    deliver(toolResult(answerWithTarjeta()), {});

    expect(cardElement().textContent).toBe("Cargando");
  });
});
