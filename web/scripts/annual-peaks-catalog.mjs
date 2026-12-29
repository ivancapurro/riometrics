// Pure rules that turn one INA series into a list of annual peaks. No network, no files.
// The rules are the same for every city: specs/008-comparacion-y-dia/spec.md.

export const RANKED_PEAK_COUNT = 10;
/** A city qualifies with this many closed years that have no long gap. */
export const MIN_COMPLETE_YEARS = 10;
/** More days in a row than this without a reading make the year incomplete. */
export const MAX_GAP_DAYS = 40;
/** A reading this far above the day before and the day after is not taken as a peak. */
export const ISOLATED_RISE_CM = 100;

const NEIGHBOR_MAX_DAYS = 3;
const HEIGHT_MIN_CM = -200;
const HEIGHT_MAX_CM = 2000;
const CENTIMETERS_PER_METER = 100;
const ART_OFFSET_MS = 180 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const HEIGHT_TEXT = /^-?(?:0|[1-9]\d{0,2})(?:[.,]\d{1,2})?$/;
const VALOR_NUMBER = /"valor"\s*:\s*(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

/** Returns the readings the rules can use, oldest first, and the rows they had to leave out. */
export function readSeriesBody(body, seriesId) {
  const rows = JSON.parse(quoteValorNumbers(body));
  if (!Array.isArray(rows)) {
    throw new Error("INA series payload must be an array");
  }
  const readings = [];
  const unreadable = [];
  for (const row of rows) {
    const reading = readingFrom(row, seriesId);
    if (reading === null) {
      unreadable.push({ timestart: row?.timestart ?? null, valor: row?.valor ?? null });
    } else {
      readings.push(reading);
    }
  }
  readings.sort((left, right) => left.instant - right.instant);
  return { readings, unreadable };
}

export function buildCatalog({ readings, seriesId, source }) {
  const days = readingsPerDay(readings);
  const years = daysPerYear(days);
  const isolated = isolatedReadings(days);
  const lastYear = Math.max(...years.keys());
  const peaks = [...years.entries()].map(([year, dates]) =>
    yearPeak({ year, dates, days, isolated, inProgress: year === lastYear }),
  );
  return {
    source,
    seriesId,
    fromYear: Math.min(...years.keys()),
    missingYears: missingYears([...years.keys()]),
    discarded: discardedReadings(peaks, isolated),
    peaks,
  };
}

export function qualifies(catalog) {
  const complete = catalog.peaks.filter((peak) => !peak.inProgress && !peak.incomplete);
  return complete.length >= MIN_COMPLETE_YEARS;
}

/** What the page needs: the closed years that can be ranked and the one in progress. */
export function rankedCatalog(catalog) {
  const closed = catalog.peaks.filter((peak) => !peak.inProgress);
  const highest = [...closed].sort(byHeight).slice(0, RANKED_PEAK_COUNT);
  const lowestRanked = highest.at(-1)?.centimeters ?? HEIGHT_MIN_CM;
  return {
    ...catalog,
    discarded: catalog.discarded.filter((reading) => reading.centimeters >= lowestRanked),
    peaks: catalog.peaks.filter((peak) => peak.inProgress || highest.includes(peak)),
  };
}

function quoteValorNumbers(body) {
  return body.replace(VALOR_NUMBER, (_match, digits) => `"valor":"${digits}"`);
}

function readingFrom(row, seriesId) {
  if (row === null || typeof row !== "object" || row.series_id !== seriesId) {
    return null;
  }
  const instant = typeof row.timestart === "string" ? Date.parse(row.timestart) : Number.NaN;
  const centimeters = centimetersOf(row.valor);
  if (Number.isNaN(instant) || centimeters === null) {
    return null;
  }
  return { instant, date: artDate(instant), centimeters };
}

function artDate(instant) {
  return new Date(instant - ART_OFFSET_MS).toISOString().slice(0, 10);
}

function centimetersOf(valor) {
  if (typeof valor !== "string" || !HEIGHT_TEXT.test(valor)) {
    return null;
  }
  const centimeters = Math.round(Number(valor.replace(",", ".")) * CENTIMETERS_PER_METER);
  return centimeters < HEIGHT_MIN_CM || centimeters > HEIGHT_MAX_CM ? null : centimeters;
}

function readingsPerDay(readings) {
  return groupBy(readings, (reading) => reading.date);
}

function daysPerYear(days) {
  return groupBy([...days.keys()], yearOf);
}

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [item]);
    } else {
      group.push(item);
    }
  }
  return groups;
}

function isolatedReadings(days) {
  const dates = [...days.keys()];
  const isolated = new Set();
  for (let index = 1; index < dates.length - 1; index += 1) {
    const before = neighbor(days, dates[index], dates[index - 1])?.at(-1);
    const after = neighbor(days, dates[index], dates[index + 1])?.at(0);
    if (before === undefined || after === undefined) {
      continue;
    }
    const highestNeighbor = Math.max(before.centimeters, after.centimeters);
    for (const reading of days.get(dates[index])) {
      if (reading.centimeters - highestNeighbor > ISOLATED_RISE_CM) {
        isolated.add(reading);
      }
    }
  }
  return isolated;
}

function neighbor(days, date, otherDate) {
  return Math.abs(daysBetween(date, otherDate)) <= NEIGHBOR_MAX_DAYS
    ? days.get(otherDate)
    : undefined;
}

function yearPeak({ year, dates, days, isolated, inProgress }) {
  const readings = dates.flatMap((date) => days.get(date)).filter((item) => !isolated.has(item));
  const highest = readings.reduce((best, item) =>
    item.centimeters >= best.centimeters ? item : best,
  );
  return {
    year,
    centimeters: highest.centimeters,
    date: highest.date,
    incomplete: !inProgress && longestGapDays(year, dates) > MAX_GAP_DAYS,
    inProgress,
    throughDate: inProgress ? dates.at(-1) : null,
  };
}

function longestGapDays(year, dates) {
  const edges = [`${year - 1}-12-31`, ...dates, `${year + 1}-01-01`];
  let longest = 0;
  for (let index = 1; index < edges.length; index += 1) {
    longest = Math.max(longest, daysBetween(edges[index - 1], edges[index]) - 1);
  }
  return longest;
}

function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / MS_PER_DAY);
}

function missingYears(years) {
  const present = new Set(years);
  const missing = [];
  for (let year = Math.min(...years); year < Math.max(...years); year += 1) {
    if (!present.has(year)) {
      missing.push(year);
    }
  }
  return missing;
}

/** Only the readings that would have been the peak of their year. */
function discardedReadings(peaks, isolated) {
  const heightByYear = new Map(peaks.map((peak) => [peak.year, peak.centimeters]));
  const discarded = new Map();
  for (const { date, centimeters } of isolated) {
    if (centimeters > heightByYear.get(yearOf(date))) {
      discarded.set(`${date} ${centimeters}`, { date, centimeters });
    }
  }
  return [...discarded.values()];
}

function byHeight(left, right) {
  if (left.centimeters === right.centimeters) {
    return right.date.localeCompare(left.date);
  }
  return right.centimeters - left.centimeters;
}

function yearOf(date) {
  return Number(date.slice(0, 4));
}
