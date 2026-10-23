import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import { rawObservation, rawSeries } from "../test/builders";
import { MS_PER_HOUR } from "./constants";
import { loadRiverPage, runRiverLoad } from "./load-river-page";
import type { FetchLike, RiverContentView } from "./types";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const SKEW_NOW = new Date("2026-10-22T08:00:00.000Z");

function okFetch(body: string): FetchLike {
  return async () => new Response(body, { status: 200 });
}

describe("loadRiverPage", () => {
  test("shows the latest height, status, age, and trend from INA", async () => {
    const warnings: string[] = [];
    const body = rawSeries([
      rawObservation({ timestart: "2026-10-21T03:00:00.000Z", valorText: "7.65" }),
      rawObservation({ valorText: "7.77", nombre: "<script>alert(1)</script>" }),
    ]);
    const view = await loadRiverPage({
      fetch: okFetch(body),
      now: () => NOW,
      warn: (message) => {
        warnings.push(message);
      },
    });
    const html = renderReading(view);

    expect(view.kind).toBe("reading");
    if (view.kind !== "reading") {
      return;
    }
    expect(view.heightLabel).toBe("7,77 m");
    expect(view.statusLabel).toBe("Evacuación");
    expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · hace ~9 h");
    expect(view.trendLine).toBe("sube 12 cm desde el 21/10");
    expect(view.staleWarning).toBeNull();
    expect(warnings).toEqual([]);
    expect(html).toContain("7,77 m");
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("alert(1)");
  });

  test("logs the skew and says recién when the client clock is behind the reading", async () => {
    const warnings: string[] = [];
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      const view = await loadRiverPage({
        fetch: okFetch(rawSeries([rawObservation({ valorText: "7.77" })])),
        now: () => SKEW_NOW,
        warn: (message) => {
          warnings.push(message);
        },
      });

      expect(view.kind).toBe("reading");
      if (view.kind !== "reading") {
        return;
      }
      expect(view.morningReadingLine).toBe("Lectura matinal del 22/10 · recién");
      expect(view.clockSkewMs).toBe(MS_PER_HOUR);
      expect(warnings).toEqual([`Client clock is behind the morning reading by ${MS_PER_HOUR} ms`]);
      expect(consoleWarn).not.toHaveBeenCalled();
    } finally {
      consoleWarn.mockRestore();
    }
  });

  test("a network failure is INA no responde and shows no numbers", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const view = await loadRiverPage({
        fetch: async () => {
          throw new TypeError("offline");
        },
        now: () => NOW,
        warn: () => undefined,
      });
      const html = renderReading(view);

      expect(view.kind).toBe("unavailable");
      expect(html).toContain("INA no responde");
      expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(/\d/);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test("an HTTP error, a timeout, and an oversized body are INA no responde", async () => {
    const http = await loadRiverPage({
      fetch: async () => new Response("no", { status: 502 }),
      now: () => NOW,
      warn: () => undefined,
    });
    const timeout = await loadRiverPage({
      fetch: async (_url, init) => hang(init.signal),
      now: () => NOW,
      warn: () => undefined,
      timeoutMs: 20,
    });
    const oversized = await loadRiverPage({
      fetch: async () => new Response("{", { status: 200 }),
      now: () => NOW,
      warn: () => undefined,
      maxBytes: 0,
    });

    expect(http.kind).toBe("unavailable");
    expect(timeout.kind).toBe("unavailable");
    expect(oversized.kind).toBe("unavailable");
  });

  test("an empty array, invalid JSON, and rows that are all invalid are sin dato", async () => {
    const empty = await loadRiverPage({
      fetch: okFetch("[]"),
      now: () => NOW,
      warn: () => undefined,
    });
    const invalid = await loadRiverPage({
      fetch: okFetch("{"),
      now: () => NOW,
      warn: () => undefined,
    });
    const discarded = await loadRiverPage({
      fetch: okFetch(rawSeries([rawObservation({ valorText: "1e1" })])),
      now: () => NOW,
      warn: () => undefined,
    });

    expect(empty).toMatchObject({
      kind: "empty",
      emptyMessage: "el INA no tiene lecturas recientes",
    });
    expect(invalid.kind).toBe("empty");
    expect(discarded.kind).toBe("empty");
    for (const view of [empty, invalid, discarded]) {
      const html = renderReading(view);
      expect(html).toContain("el INA no tiene lecturas recientes");
      expect(html).not.toContain("0,00 m");
    }
  });

  test("running the load again reads INA again and the promise settles", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      throw new TypeError("offline");
    };
    const seen: RiverContentView[] = [];
    const run = {
      fetch,
      now: () => NOW,
      warn: () => undefined,
      signal: new AbortController().signal,
      onView: (view: RiverContentView) => {
        seen.push(view);
      },
    };

    await runRiverLoad(run);
    await runRiverLoad({ ...run, signal: new AbortController().signal });

    expect(calls).toBe(4);
    expect(seen.map((view) => view.kind)).toEqual(["unavailable", "unavailable"]);
  });
});

function renderReading(view: RiverContentView): string {
  return renderToStaticMarkup(<RiverStatusPage view={view} onRetry={() => undefined} />);
}

function hang(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise((_resolve, reject) => {
    if (signal === undefined || signal === null) {
      reject(new Error("missing AbortSignal"));
      return;
    }
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}
