import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import {
  cityFactory,
  memoryCityStore,
  rawObservation,
  rawSeries,
  requireCity,
} from "../test/builders";
import {
  EMPTY_READINGS_TEXT,
  INA_READING_NOTE_TAIL,
  INA_UNAVAILABLE_TEXT,
  LAST_KNOWN_NOTICE_TEXT,
  MS_PER_HOUR,
  RECENT_AGE_LABEL,
  RETRY_LABEL,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import { type LastReadingStore, lastReadingStore } from "./last-reading";
import { type LoadRiverPageDeps, loadRiverPage, runRiverLoad } from "./load-river-page";
import { formatStaleWarning } from "./stale-warning";
import type { FetchLike, RiverContentView } from "./types";

const NOW = new Date("2026-10-22T18:00:00.000Z");
const SKEW_NOW = new Date("2026-10-22T08:00:00.000Z");
const SHORT_TIMEOUT_MS = 20;
const EMPTY_BODY_CAP_BYTES = 0;
const ATTEMPTS_WITH_ONE_RETRY = 2;
const INVALID_UTF8_LEAD_BYTE = 0xff;
const READING_CM = 777;
const READING_DATE = "2026-10-22";

function okFetch(body: string): FetchLike {
  return async () => new Response(body, { status: 200 });
}

function sharedReadings(): LastReadingStore {
  const store = memoryCityStore();
  return lastReadingStore(() => store);
}

function failingFetch(): FetchLike {
  return async () => {
    throw new TypeError("offline");
  };
}

function loadDeps(fetch: FetchLike, extra: Partial<LoadRiverPageDeps> = {}): LoadRiverPageDeps {
  return {
    city: cityFactory(),
    fetch,
    now: () => NOW,
    warn: () => undefined,
    lastReadings: lastReadingStore(() => memoryCityStore()),
    ...extra,
  };
}

describe("loadRiverPage", () => {
  test("shows the latest height, status, age, and trend from INA", async () => {
    const warnings: string[] = [];
    const body = rawSeries([
      rawObservation({ timestart: "2026-10-21T03:00:00.000Z", valorText: "7.65" }),
      rawObservation({ valorText: "7.77", nombre: "<script>alert(1)</script>" }),
    ]);
    const view = await loadRiverPage(
      loadDeps(okFetch(body), {
        warn: (message) => {
          warnings.push(message);
        },
      }),
    );
    const html = renderReading(view);

    expect(view.kind).toBe("reading");
    if (view.kind !== "reading") {
      return;
    }
    expect(view.heightLabel).toBe("7,77 m");
    expect(view.status?.label).toBe("Sobre nivel de evacuación");
    expect(view.morningReadingLine).toBe(
      `Medido el 22/10 por la mañana, hace ~9 h ${INA_READING_NOTE_TAIL}`,
    );
    expect(view.trendLine).toBe("Subió 12 cm desde el 21/10");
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
      const view = await loadRiverPage(
        loadDeps(okFetch(rawSeries([rawObservation({ valorText: "7.77" })])), {
          now: () => SKEW_NOW,
          warn: (message) => {
            warnings.push(message);
          },
        }),
      );

      expect(view.kind).toBe("reading");
      if (view.kind !== "reading") {
        return;
      }
      expect(view.morningReadingLine).toBe(
        `Medido el 22/10 por la mañana, ${RECENT_AGE_LABEL} ${INA_READING_NOTE_TAIL}`,
      );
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
      const view = await loadRiverPage(
        loadDeps(async () => {
          throw new TypeError("offline");
        }),
      );
      const html = renderReading(view);

      expect(view.kind).toBe("unavailable");
      expect(html).toContain(INA_UNAVAILABLE_TEXT);
      expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(/\d/);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test("an HTTP error, a timeout, and an oversized body are INA no responde", async () => {
    const http = await loadRiverPage(loadDeps(async () => new Response("no", { status: 502 })));
    const timeout = await loadRiverPage(
      loadDeps(async (_url, init) => hang(init.signal), { timeoutMs: SHORT_TIMEOUT_MS }),
    );
    const oversized = await loadRiverPage(
      loadDeps(async () => new Response("{", { status: 200 }), { maxBytes: EMPTY_BODY_CAP_BYTES }),
    );

    expect(http.kind).toBe("unavailable");
    expect(timeout.kind).toBe("unavailable");
    expect(oversized.kind).toBe("unavailable");
  });

  test.each([
    ["an empty array", "[]"],
    ["an array whose rows are all invalid", rawSeries([rawObservation({ valorText: "1e1" })])],
  ])("%s is sin dato", async (_label, body) => {
    const view = await loadRiverPage(loadDeps(okFetch(body)));
    const html = renderReading(view);

    expect(view).toMatchObject({ kind: "empty", emptyMessage: EMPTY_READINGS_TEXT });
    expect(html).toContain(EMPTY_READINGS_TEXT);
    expect(html).not.toContain(INA_UNAVAILABLE_TEXT);
    expect(html).not.toContain(formatHeightMeters(0));
  });

  test.each([
    ["broken JSON", "{"],
    ["JSON that is not an array", '{"valor":7.77}'],
  ])("%s is INA no responde", async (_label, body) => {
    await expectUnavailable(okFetch(body));
  });

  test("a body that is not UTF-8 is INA no responde", async () => {
    await expectUnavailable(notUtf8Fetch());
  });

  test("running the load again reads INA again and the promise settles", async () => {
    let calls = 0;
    const fetch: FetchLike = async () => {
      calls += 1;
      throw new TypeError("offline");
    };
    const seen: RiverContentView[] = [];
    const run = {
      ...loadDeps(fetch),
      signal: new AbortController().signal,
      onView: (view: RiverContentView) => {
        seen.push(view);
      },
    };

    await runRiverLoad(run);
    await runRiverLoad({ ...run, signal: new AbortController().signal });

    expect(calls).toBe(2 * ATTEMPTS_WITH_ONE_RETRY);
    expect(seen.map((view) => view.kind)).toEqual(["unavailable", "unavailable"]);
  });
});

describe("when INA does not respond", () => {
  const GOOD_BODY = rawSeries([rawObservation({ valorText: "7.77" })]);

  test("the last height this device saw shows with the notice, the stale warning and Reintentar", async () => {
    const remembered = sharedReadings();
    await loadRiverPage(loadDeps(okFetch(GOOD_BODY), { lastReadings: remembered }));

    const view = await loadRiverPage(loadDeps(failingFetch(), { lastReadings: remembered }));
    const html = renderReading(view);

    expect(view).toMatchObject({
      kind: "reading",
      heightLabel: formatHeightMeters(READING_CM),
      notice: LAST_KNOWN_NOTICE_TEXT,
      staleWarning: formatStaleWarning(READING_DATE),
    });
    expect(html).toContain(LAST_KNOWN_NOTICE_TEXT);
    expect(html).toContain(formatHeightMeters(READING_CM));
    expect(html).toContain(RETRY_LABEL);
    expect(html).not.toContain(INA_UNAVAILABLE_TEXT);
  });

  test("a payload in the wrong format shows the last height too", async () => {
    const remembered = sharedReadings();
    await loadRiverPage(loadDeps(okFetch(GOOD_BODY), { lastReadings: remembered }));

    const view = await loadRiverPage(loadDeps(okFetch("{"), { lastReadings: remembered }));

    expect(view).toMatchObject({ kind: "reading", notice: LAST_KNOWN_NOTICE_TEXT });
  });

  test("an empty series does not replace the last good reading", async () => {
    const remembered = sharedReadings();
    await loadRiverPage(loadDeps(okFetch(GOOD_BODY), { lastReadings: remembered }));
    await loadRiverPage(loadDeps(okFetch("[]"), { lastReadings: remembered }));

    const view = await loadRiverPage(loadDeps(failingFetch(), { lastReadings: remembered }));

    expect(view).toMatchObject({ kind: "reading", heightLabel: formatHeightMeters(READING_CM) });
  });

  test("a reading stored for another city is not shown", async () => {
    const remembered = sharedReadings();
    await loadRiverPage(loadDeps(okFetch(GOOD_BODY), { lastReadings: remembered }));

    const view = await loadRiverPage(
      loadDeps(failingFetch(), { city: requireCity("goya"), lastReadings: remembered }),
    );

    expect(view.kind).toBe("unavailable");
  });

  test("with nothing stored, a failed read stays INA no responde", async () => {
    const view = await loadRiverPage(
      loadDeps(failingFetch(), { lastReadings: lastReadingStore(() => memoryCityStore()) }),
    );

    expect(view.kind).toBe("unavailable");
  });
});

async function expectUnavailable(fetch: FetchLike): Promise<void> {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    const view = await loadRiverPage(loadDeps(fetch));
    const html = renderReading(view);
    expect(view.kind).toBe("unavailable");
    expect(html).toContain(INA_UNAVAILABLE_TEXT);
    expect(html).not.toContain(EMPTY_READINGS_TEXT);
    expect(consoleError).not.toHaveBeenCalled();
  } finally {
    consoleError.mockRestore();
  }
}

function notUtf8Fetch(): FetchLike {
  const bytes = new Uint8Array([INVALID_UTF8_LEAD_BYTE]);
  return async () => new Response(bytes, { status: 200 });
}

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
