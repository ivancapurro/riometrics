import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { RiverStatusPage } from "../components/river-status-page";
import {
  cityFactory,
  memoryCityStore,
  rawObservation,
  rawSeries,
  requireCity,
} from "../test/builders";
import { morningAnchor } from "./art-time";
import { INA_READING_NOTE_TAIL, MS_PER_HOUR, STALE_READING_AFTER_HOURS } from "./constants";
import { lastReadingStore } from "./last-reading";
import { loadRiverPage } from "./load-river-page";
import { formatNumberUnit } from "./number-unit";
import { formatStaleWarning } from "./stale-warning";
import type { City, ReadingPageView } from "./types";

const NOW_ON_22_OCT = new Date("2026-10-22T18:00:00.000Z");
const SHOWN_ON_22_OCT = "2026-10-22";
const LEVEL_777 = "7.77";
const LEVEL_774 = "7.74";
const LEVEL_770 = "7.70";
const LEVEL_765 = "7.65";
const LEVEL_775 = "7.75";
const LEVEL_750 = "7.50";
const REJECTED_LEVEL = "20.01";
const ONE_MS_PAST_STALE = 1;
const STALE_SHOWN_DATE = "2026-10-20";
const NBSP = "\u00A0";

test("Hoy 7,77 m, ayer (21/10) 7,74 m → Subió 3 cm desde el 21/10", async () => {
  const body = rawSeries([point("2026-10-21", LEVEL_774), point(SHOWN_ON_22_OCT, LEVEL_777)]);

  const view = await readingOn(body, NOW_ON_22_OCT);

  expect(view.trendLine).toBe(`Subió 3${NBSP}cm desde el 21/10`);
});

test("22/10 7,77 m, falta 21/10, 19/10 7,65 m → Subió 12 cm desde el 19/10 (en 3 días)", async () => {
  const body = rawSeries([point("2026-10-19", LEVEL_765), point(SHOWN_ON_22_OCT, LEVEL_777)]);

  const view = await readingOn(body, NOW_ON_22_OCT);

  expect(view.trendLine).toBe(`Subió 12${NBSP}cm desde el 19/10 (en 3${NBSP}días)`);
  expect(view.trendLine).not.toContain("vs");
});

test("22/10 7,70 m, última anterior 15/10 7,75 m (7 días) → Bajó 5 cm desde el 15/10 (en 7 días)", async () => {
  const body = rawSeries([point("2026-10-15", LEVEL_775), point(SHOWN_ON_22_OCT, LEVEL_770)]);

  const view = await readingOn(body, NOW_ON_22_OCT);

  expect(view.trendLine).toBe(`Bajó 5${NBSP}cm desde el 15/10 (en 7${NBSP}días)`);
  expect(view.trendLine).not.toContain("vs");
});

test("22/10 y última anterior 14/10 (8 días) → sin tendencia", async () => {
  const body = rawSeries([point("2026-10-14", LEVEL_775), point(SHOWN_ON_22_OCT, LEVEL_770)]);

  const view = await readingOn(body, NOW_ON_22_OCT);
  const html = renderReading(view);

  expect(view.trendLine).toBeNull();
  expect(html).not.toContain('data-testid="river-trend"');
  expect(html).not.toContain("desde el");
});

test("22/10 y 18/10 con la misma altura → Igual desde el 18/10 (en 4 días)", async () => {
  const body = rawSeries([point("2026-10-18", LEVEL_777), point(SHOWN_ON_22_OCT, LEVEL_777)]);

  const view = await readingOn(body, NOW_ON_22_OCT);

  expect(view.trendLine).toBe(`Igual desde el 18/10 (en 4${NBSP}días)`);
  expect(view.trendLine).not.toContain("cm");
  expect(view.trendLine).not.toContain("vs");
});

test("Ninguna lectura anterior a la mostrada → sin tendencia", async () => {
  const body = rawSeries([point(SHOWN_ON_22_OCT, LEVEL_777)]);

  const view = await readingOn(body, NOW_ON_22_OCT);
  const html = renderReading(view);

  expect(view.trendLine).toBeNull();
  expect(view.heightLabel).toBe(`7,77${NBSP}m`);
  expect(html).not.toContain('data-testid="river-trend"');
});

test("Lectura mostrada vieja (aviso de 40 h) → tendencia contra la anterior a esa, con el aviso arriba", async () => {
  const body = rawSeries([point("2026-10-17", LEVEL_765), point(STALE_SHOWN_DATE, LEVEL_777)]);
  const now = oneMillisecondPastStale(STALE_SHOWN_DATE);

  const view = await readingOn(body, now);
  const html = renderReading(view);
  const trendLine = view.trendLine;

  expect(view.morningReadingLine).toBe(
    `Medido el 20/10 a las 06:00, hace ~${formatNumberUnit(STALE_READING_AFTER_HOURS, "h")} ${INA_READING_NOTE_TAIL}`,
  );
  expect(view.staleWarning).toBe(formatStaleWarning(STALE_SHOWN_DATE));
  expect(trendLine).not.toBeNull();
  if (trendLine === null) {
    throw new Error("expected a trend line");
  }
  const warning = indexOfText(html, formatStaleWarning(STALE_SHOWN_DATE));
  const height = indexOfText(html, view.heightLabel);
  const trend = indexOfText(html, trendLine);

  expect(trendLine).toBe(`Subió 12${NBSP}cm desde el 17/10 (en 3${NBSP}días)`);
  expect(warning).toBeLessThan(height);
  expect(height).toBeLessThan(trend);
});

test("la base se cuenta por fecha ART: 14/10 23:30 ART está a 8 días del 22/10 → sin tendencia", async () => {
  const body = rawSeries([
    rawObservation({ timestart: "2026-10-15T02:30:00.000Z", valorText: LEVEL_775 }),
    point(SHOWN_ON_22_OCT, LEVEL_770),
  ]);

  const view = await readingOn(body, NOW_ON_22_OCT);
  const html = renderReading(view);

  expect(view.trendLine).toBeNull();
  expect(html).not.toContain('data-testid="river-trend"');
});

test("la base se cuenta por fecha ART: 15/10 00:00 ART está a 7 días del 22/10 → Bajó 5 cm desde el 15/10 (en 7 días)", async () => {
  const body = rawSeries([
    rawObservation({ timestart: "2026-10-15T03:00:00.000Z", valorText: LEVEL_775 }),
    point(SHOWN_ON_22_OCT, LEVEL_770),
  ]);

  const view = await readingOn(body, NOW_ON_22_OCT);

  expect(view.trendLine).toBe(`Bajó 5${NBSP}cm desde el 15/10 (en 7${NBSP}días)`);
});

test("base 20/10 a 7,50 m → Subió 27 cm desde el 20/10 (en 2 días)", async () => {
  const body = rawSeries([point("2026-10-20", LEVEL_750), point(SHOWN_ON_22_OCT, LEVEL_777)]);

  const view = await readingOn(body, NOW_ON_22_OCT);

  expect(view.trendLine).toBe(`Subió 27${NBSP}cm desde el 20/10 (en 2${NBSP}días)`);
});

test("Una lectura rechazada entre medio no sirve de base; se usa la anterior válida", async () => {
  const body = rawSeries([
    point("2026-10-19", LEVEL_765),
    point("2026-10-21", REJECTED_LEVEL),
    point(SHOWN_ON_22_OCT, LEVEL_777),
  ]);

  const view = await readingOn(body, NOW_ON_22_OCT);

  expect(view.heightLabel).toBe(`7,77${NBSP}m`);
  expect(view.trendLine).toBe(`Subió 12${NBSP}cm desde el 19/10 (en 3${NBSP}días)`);
  expect(view.trendLine).not.toContain("21/10");
});

test("Santo Tomé: a flood of 16,33 m is shown as the current height", async () => {
  const santoTome = requireCity("santo-tome");
  const body = rawSeries([
    rawObservation({
      timestart: morningAnchor(SHOWN_ON_22_OCT).toISOString(),
      valorText: "16.33",
      seriesId: santoTome.seriesId,
    }),
  ]);

  const view = await readingOn(body, NOW_ON_22_OCT, santoTome);

  expect(view.heightLabel).toBe(`16,33${NBSP}m`);
});

function point(calendarDate: string, valorText: string): string {
  return rawObservation({ timestart: morningAnchor(calendarDate).toISOString(), valorText });
}

async function readingOn(
  body: string,
  now: Date,
  city: City = cityFactory(),
): Promise<ReadingPageView> {
  const view = await loadRiverPage({
    city,
    fetch: async () => new Response(body, { status: 200 }),
    now: () => now,
    warn: () => undefined,
    lastReadings: lastReadingStore(() => memoryCityStore()),
  });
  if (view.kind !== "reading") {
    throw new Error("expected a reading view");
  }
  return view;
}

function oneMillisecondPastStale(calendarDate: string): Date {
  const ageMs = STALE_READING_AFTER_HOURS * MS_PER_HOUR + ONE_MS_PAST_STALE;
  return new Date(morningAnchor(calendarDate).getTime() + ageMs);
}

function renderReading(view: ReadingPageView): string {
  return renderToStaticMarkup(<RiverStatusPage view={view} onRetry={noop} />);
}

function indexOfText(html: string, text: string): number {
  const index = html.indexOf(text);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

function noop(): void {}
