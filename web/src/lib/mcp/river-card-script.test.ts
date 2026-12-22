// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, test } from "vitest";

import { flushPendingWork } from "../../test/fetch-stubs";
import { heightAnswer, historyAnswerFactory } from "../../test/river-answers";
import {
  CITY_OFFICIAL_REFERRAL_TEXT,
  HISTORY_ERROR_TEXT,
  UNOFFICIAL_NOTICE_TEXT,
} from "../constants";
import type { CurrentHeightAnswer } from "../river-query-answers";
import { DEFAULT_PLOT_WIDTH } from "../series-chart-geometry";
import { buildRiverCard } from "./river-card";

const SCRIPT = readFileSync(join(process.cwd(), "src/lib/mcp/card/card.js"), "utf8");
const INITIALIZE_ID = 1;
const NOTICE = `${UNOFFICIAL_NOTICE_TEXT} ${CITY_OFFICIAL_REFERRAL_TEXT}`;
const CONTENT_HEIGHT = 420.4;

type Message = Record<string, unknown>;
type Listener = (event: { source: unknown; data: unknown }) => void;

type Chat = {
  sent: Message[];
  /** What the card asked to observe. */
  observed: unknown[];
  resize: () => void;
  /** Runs what the card left for the next frame. */
  nextFrame: () => void;
  deliver: (message: Message, source?: unknown) => void;
};

/** The chat that frames the card: it gets the card's messages and sends its own. */
function openCard({ innerWidth = 360 } = {}): Chat {
  const sent: Message[] = [];
  const listeners: Listener[] = [];
  const observed: unknown[] = [];
  const resizeCallbacks: (() => void)[] = [];
  const frames: (() => void)[] = [];
  const parent = { postMessage: (message: Message) => sent.push(message) };
  class FakeResizeObserver {
    constructor(callback: () => void) {
      resizeCallbacks.push(callback);
    }
    observe(target: unknown): void {
      observed.push(target);
    }
  }
  runInNewContext(SCRIPT, {
    window: {
      parent,
      innerWidth,
      addEventListener: (_type: string, listener: Listener) => listeners.push(listener),
    },
    document,
    ResizeObserver: FakeResizeObserver,
    requestAnimationFrame: (callback: () => void) => frames.push(callback),
  });
  return {
    sent,
    observed,
    resize: () => {
      for (const callback of resizeCallbacks) {
        callback();
      }
    },
    nextFrame: () => {
      for (const callback of frames.splice(0)) {
        callback();
      }
    },
    deliver: (message, source = parent) => {
      for (const listener of listeners) {
        listener({ source, data: { jsonrpc: "2.0", ...message } });
      }
    },
  };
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

function answerWithTarjeta(overrides: Partial<CurrentHeightAnswer> = {}) {
  const height = heightAnswer(overrides);
  return { ...height, tarjeta: buildRiverCard({ height, history: historyAnswerFactory() }) };
}

function sizesOf(sent: readonly Message[]): unknown[] {
  return sent
    .filter((message) => message.method === "ui/notifications/size-changed")
    .map((message) => message.params);
}

/** The test document has no layout and no fonts, so both are set here. */
function giveDocumentLayout(): void {
  document.documentElement.getBoundingClientRect = () => new DOMRect(0, 0, 0, CONTENT_HEIGHT);
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { load: async () => [] },
  });
}

function labelsMeasure(width: number): void {
  const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
  Object.defineProperty(Object.getPrototypeOf(label), "getComputedTextLength", {
    configurable: true,
    value: () => width,
  });
}

beforeEach(() => {
  document.title = "Riometrics";
  document.documentElement.removeAttribute("style");
  giveDocumentLayout();
  labelsMeasure(0);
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

describe("the size", () => {
  function connectedCard(options?: { innerWidth: number }): Chat {
    const chat = openCard(options);
    chat.deliver({ id: INITIALIZE_ID, result: {} });
    return chat;
  }

  test("is the content's, measured once per frame and sent only when it changes", () => {
    const { sent, resize, nextFrame } = connectedCard();

    resize();
    resize();
    nextFrame();
    resize();
    nextFrame();

    expect(sizesOf(sent)).toEqual([{ width: 360, height: Math.ceil(CONTENT_HEIGHT) }]);
    expect(document.documentElement.style.height).toBe("");
  });

  test("follows the page and its body, once, also if the chat repeats its first reply", () => {
    const { sent, observed, deliver } = connectedCard();

    deliver({ id: INITIALIZE_ID, result: {} });

    expect(observed).toEqual([document.documentElement, document.body]);
    expect(
      sent.filter((message) => message.method === "ui/notifications/initialized"),
    ).toHaveLength(1);
  });

  test("is not sent while the chat has the card hidden", () => {
    const { sent, nextFrame } = connectedCard({ innerWidth: 0 });

    nextFrame();

    expect(sizesOf(sent)).toEqual([]);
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

    deliver(toolResult(answerWithTarjeta({ ciudad: markup })));

    expect(cardElement().querySelector(".card-city")?.textContent).toBe(markup);
    expect(cardElement().querySelector("img")).toBeNull();
  });

  test("shows the error and the notice, and no height, when there is no data", () => {
    const { deliver } = openCard();

    deliver(toolResult({ error: "INA no responde.", aviso: "No es una alerta oficial." }));

    expect(cardElement().textContent).toBe("INA no responde.No es una alerta oficial.");
  });

  test("says why there is no chart, and gives the levels in words", () => {
    const { deliver } = openCard();
    const height = heightAnswer();

    deliver(toolResult({ ...height, tarjeta: buildRiverCard({ height, history: null }) }));

    const shown = cardElement();
    expect(shown.querySelector(".card-chart")).toBeNull();
    expect(shown.querySelector(".card-levels")?.textContent).toContain("Evacuación");
    expect(shown.textContent).toContain(HISTORY_ERROR_TEXT);
    expect(shown.textContent).not.toMatch(/null|undefined|false/);
  });

  test("shows a city without levels with no status", () => {
    const { deliver } = openCard();

    deliver(toolResult(answerWithTarjeta({ nivel_alerta_m: null, nivel_evacuacion_m: null })));

    const shown = cardElement();
    expect(shown.querySelector(".card-height")).not.toBeNull();
    expect(shown.querySelector(".card-status")).toBeNull();
    expect(shown.querySelector(".chart-level")).toBeNull();
    expect(shown.textContent).not.toMatch(/null|undefined|false/);
  });

  test.each([
    { font: "the card's", width: 100, narrowed: 0 },
    { font: "a wider", width: 400, narrowed: 2 },
  ])("narrows $narrowed level labels in $font font", async ({ width, narrowed }) => {
    labelsMeasure(width);
    const { deliver } = openCard();

    deliver(toolResult(answerWithTarjeta()));
    await flushPendingWork();

    const labels = [...cardElement().querySelectorAll(".chart-text")].filter(
      (label) => label.getAttribute("textLength") !== null,
    );
    expect(labels).toHaveLength(narrowed);
    for (const label of labels) {
      const end = Number(label.getAttribute("x")) + Number(label.getAttribute("textLength"));
      expect(end).toBeLessThanOrEqual(DEFAULT_PLOT_WIDTH);
    }
  });

  test("says that the question was cancelled", () => {
    const { deliver } = openCard();

    deliver({ method: "ui/notifications/tool-cancelled", params: { reason: "user" } });

    expect(cardElement().textContent).toBe("La consulta se canceló.");
  });

  test("gives the notice, and no height, when a failure comes without its details", () => {
    const { deliver } = openCard();

    deliver({ method: "ui/notifications/tool-result", params: { isError: true, content: [] } });

    expect(cardElement().textContent).toContain("No hay un dato para mostrar.");
    expect(cardElement().querySelector(".card-notice")?.textContent).toBe(NOTICE);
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
