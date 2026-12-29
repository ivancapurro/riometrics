// Builds the annual peaks of every city from its INA series:
//   src/lib/annual-peaks.json         every year, to review the data. Not in the browser.
//   src/lib/annual-peaks-ranked.json  only what the page shows.
// The 13 series are about 125 MB, so it asks for one at a time and waits in between.
// Run from web/: node scripts/annual-peaks.mjs

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { CITIES, INA_ORIGIN } from "../src/lib/constants.ts";
import { buildCatalog, qualifies, rankedCatalog, readSeriesBody } from "./annual-peaks-catalog.mjs";

const HISTORY_START = "1850-01-01";
const ART_OFFSET_MS = 180 * 60 * 1000;
const FETCH_TIMEOUT_MS = 180_000;
const PAUSE_BETWEEN_SERIES_MS = 5_000;
const UNREADABLE_SAMPLE_COUNT = 5;

/** Known INA heights. If the series stops matching them, nothing is written. */
const CONTROLS_BY_CITY = {
  "paso-de-la-patria": [
    { year: 1983, centimeters: 954, date: "1983-06-21" },
    { year: 1992, centimeters: 890, date: "1992-06-07" },
    { year: 1998, centimeters: 869, date: "1998-05-04" },
  ],
};

const OUTPUT_DIR = join(dirname(fileURLToPath(import.meta.url)), "../src/lib");

await writeAnnualPeaks();

async function writeAnnualPeaks() {
  const timeend = artToday();
  const all = {};
  const ranked = {};
  for (const city of CITIES) {
    const catalog = await cityCatalog(city, timeend);
    if (qualifies(catalog)) {
      all[city.slug] = catalog;
      ranked[city.slug] = rankedCatalog(catalog);
    } else {
      console.warn(`${city.name}: left out, too few complete years`);
    }
    await wait(PAUSE_BETWEEN_SERIES_MS);
  }
  await writeJson("annual-peaks.json", all);
  await writeJson("annual-peaks-ranked.json", ranked);
}

async function cityCatalog(city, timeend) {
  const url = seriesUrl(city.seriesId, timeend);
  const { readings, unreadable } = readSeriesBody(await readSeries(url), city.seriesId);
  const catalog = buildCatalog({
    readings,
    seriesId: city.seriesId,
    source: `INA (Instituto Nacional del Agua), escala ${city.name}, serie ${city.seriesId}. ${url}`,
  });
  assertControls(city.slug, catalog.peaks);
  reportCity({ city, catalog, unreadable });
  return catalog;
}

function seriesUrl(seriesId, timeend) {
  const url = new URL(`${INA_ORIGIN}/a5/obs/puntual/series/${seriesId}/observaciones`);
  url.searchParams.set("timestart", HISTORY_START);
  url.searchParams.set("timeend", timeend);
  return url.toString();
}

async function readSeries(url) {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`INA responded with HTTP ${response.status}`);
  }
  return await response.text();
}

function artToday() {
  return new Date(Date.now() - ART_OFFSET_MS).toISOString().slice(0, 10);
}

function assertControls(slug, peaks) {
  for (const control of CONTROLS_BY_CITY[slug] ?? []) {
    const peak = peaks.find((candidate) => candidate.year === control.year);
    if (peak?.centimeters !== control.centimeters || peak.date !== control.date) {
      throw new Error(
        `Control ${control.year} was ${peak?.centimeters} on ${peak?.date}, expected ${control.centimeters} on ${control.date}`,
      );
    }
  }
}

function reportCity({ city, catalog, unreadable }) {
  const incomplete = catalog.peaks.filter((peak) => peak.incomplete).map((peak) => peak.year);
  console.log(`${city.name}: ${catalog.peaks.length} years since ${catalog.fromYear}`);
  console.log(`  missing: ${catalog.missingYears.join(", ") || "none"}`);
  console.log(`  incomplete: ${incomplete.join(", ") || "none"}`);
  console.log(`  discarded: ${JSON.stringify(catalog.discarded)}`);
  console.log(
    `  unreadable: ${unreadable.length} ${JSON.stringify(unreadable.slice(0, UNREADABLE_SAMPLE_COUNT))}`,
  );
}

async function writeJson(name, value) {
  await writeFile(join(OUTPUT_DIR, name), `${JSON.stringify(value, null, 2)}\n`);
}
