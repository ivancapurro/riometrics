// Builds src/lib/annual-peaks.json from INA series 18.
// The full series is about 7 MB and stays out of the browser.
// Run from web/: node scripts/annual-peaks.mjs

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SERIES_ID = 18;
const FROM_YEAR = 1956;
const INA_ORIGIN = "https://alerta.ina.gob.ar";
const ART_OFFSET_MS = 180 * 60 * 1000;
const FETCH_TIMEOUT_MS = 60_000;
const HEIGHT_TEXT = /^-?(?:0|[1-9]\d{0,2})(?:[.,]\d{1,2})?$/;
const VALOR_NUMBER = /"valor"\s*:\s*(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

// Serie 18 has large gaps in these two years (issue #28).
const INCOMPLETE_YEARS = new Set([1956, 1987]);

const CONTROL_HEIGHTS = [
  { year: 1983, centimeters: 954, date: "1983-06-21" },
  { year: 1992, centimeters: 890 },
  { year: 1998, centimeters: 869 },
];

const OUTPUT = join(dirname(fileURLToPath(import.meta.url)), "../src/lib/annual-peaks.json");

await writeAnnualPeaks();

async function writeAnnualPeaks() {
  const timeend = artToday();
  const body = await readSeries(timeend);
  const catalog = buildCatalog(collectPeaks(body), timeend);
  assertControls(catalog.peaks);
  await writeFile(OUTPUT, `${JSON.stringify(catalog, null, 2)}\n`);
}

async function readSeries(timeend) {
  const url = new URL(`${INA_ORIGIN}/a5/obs/puntual/series/${SERIES_ID}/observaciones`);
  url.searchParams.set("timestart", `${FROM_YEAR}-01-01`);
  url.searchParams.set("timeend", timeend);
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
  const shifted = new Date(Date.now() - ART_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

function collectPeaks(body) {
  const rows = JSON.parse(quoteValorNumbers(body));
  if (!Array.isArray(rows)) {
    throw new Error("INA series payload must be an array");
  }
  const peaks = new Map();
  for (const row of rows) {
    keepReading(peaks, readingFrom(row));
  }
  return peaks;
}

function quoteValorNumbers(body) {
  return body.replace(VALOR_NUMBER, (match) => quotedValor(match));
}

function quotedValor(match) {
  const colon = match.indexOf(":");
  const digits = match.slice(colon + 1).trim();
  return `"valor":${JSON.stringify(digits)}`;
}

function readingFrom(row) {
  if (row === null || typeof row !== "object" || row.series_id !== SERIES_ID) {
    return null;
  }
  const date = artDate(row.timestart);
  const centimeters = centimetersOf(row.valor);
  if (date === null || centimeters === null || yearOf(date) < FROM_YEAR) {
    return null;
  }
  return { date, centimeters };
}

function artDate(iso) {
  if (typeof iso !== "string") {
    return null;
  }
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) {
    return null;
  }
  return utcDate(new Date(ms - ART_OFFSET_MS));
}

function utcDate(instant) {
  const year = String(instant.getUTCFullYear()).padStart(4, "0");
  const month = String(instant.getUTCMonth() + 1).padStart(2, "0");
  const day = String(instant.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function centimetersOf(valor) {
  if (typeof valor !== "string" || !HEIGHT_TEXT.test(valor)) {
    return null;
  }
  return metersTextToCm(valor);
}

function metersTextToCm(text) {
  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;
  const separator = unsigned.search(/[.,]/);
  const whole = separator === -1 ? unsigned : unsigned.slice(0, separator);
  const fraction = separator === -1 ? "" : unsigned.slice(separator + 1);
  const centimeters = Number(whole) * 100 + Number(`${fraction}00`.slice(0, 2));
  return negative ? -centimeters : centimeters;
}

function keepReading(peaks, reading) {
  if (reading === null) {
    return;
  }
  const year = yearOf(reading.date);
  const current = peaks.get(year);
  peaks.set(year, current === undefined ? firstPeak(reading) : keepPeak(current, reading));
}

function firstPeak(reading) {
  return { centimeters: reading.centimeters, date: reading.date, lastDate: reading.date };
}

function keepPeak(current, reading) {
  const lastDate = laterDate(reading.date, current.lastDate);
  if (prefers(reading, current)) {
    return { centimeters: reading.centimeters, date: reading.date, lastDate };
  }
  return { centimeters: current.centimeters, date: current.date, lastDate };
}

function laterDate(left, right) {
  if (left > right) {
    return left;
  }
  return right;
}

function prefers(reading, current) {
  if (reading.centimeters === current.centimeters) {
    return reading.date > current.date;
  }
  return reading.centimeters > current.centimeters;
}

function buildCatalog(peaks, timeend) {
  const throughYear = yearOf(latestDate(peaks));
  const url = seriesUrl(timeend);
  return {
    source: `INA (Instituto Nacional del Agua), escala Paso de la Patria, serie ${SERIES_ID}. ${url}`,
    seriesId: SERIES_ID,
    fromYear: FROM_YEAR,
    peaks: [...peaks.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(([year, info]) => toPeak(year, info, throughYear)),
  };
}

function latestDate(peaks) {
  let latest = `${FROM_YEAR}-01-01`;
  for (const info of peaks.values()) {
    if (info.lastDate > latest) {
      latest = info.lastDate;
    }
  }
  return latest;
}

function seriesUrl(timeend) {
  const url = new URL(`${INA_ORIGIN}/a5/obs/puntual/series/${SERIES_ID}/observaciones`);
  url.searchParams.set("timestart", `${FROM_YEAR}-01-01`);
  url.searchParams.set("timeend", timeend);
  return url.toString();
}

function toPeak(year, info, throughYear) {
  const inProgress = year === throughYear;
  return {
    year,
    centimeters: info.centimeters,
    date: info.date,
    incomplete: INCOMPLETE_YEARS.has(year) && !inProgress,
    inProgress,
    throughDate: inProgress ? info.lastDate : null,
  };
}

function assertControls(peaks) {
  const byYear = new Map(peaks.map((peak) => [peak.year, peak]));
  for (const control of CONTROL_HEIGHTS) {
    assertControl(byYear.get(control.year), control);
  }
}

function assertControl(peak, control) {
  if (peak === undefined || peak.centimeters !== control.centimeters) {
    throw new Error(
      `Control ${control.year} was ${peak?.centimeters}, expected ${control.centimeters}`,
    );
  }
  if (control.date !== undefined && peak.date !== control.date) {
    throw new Error(`Control ${control.year} was on ${peak.date}, expected ${control.date}`);
  }
}

function yearOf(date) {
  return Number(date.slice(0, 4));
}
