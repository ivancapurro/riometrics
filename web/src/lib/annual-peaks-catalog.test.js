import { describe, expect, test } from "vitest";

import {
  buildCatalog,
  MAX_GAP_DAYS,
  MIN_COMPLETE_YEARS,
  qualifies,
  readSeriesBody,
} from "../../scripts/annual-peaks-catalog.mjs";

const SERIES_ID = 23;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

describe("readSeriesBody", () => {
  test("keeps heights as written and reports the rows it cannot use", () => {
    const { readings, unreadable } = readSeriesBody(
      seriesBody([
        ["2017-06-07", "14.01"],
        ["2017-06-08", "17.38"],
        ["2017-12-17", "1000000000000"],
        ["2017-12-18", "5.965"],
      ]),
      SERIES_ID,
    );

    expect(readings.map((reading) => reading.centimeters)).toEqual([1401, 1738]);
    expect(unreadable.map((row) => row.valor)).toEqual(["1000000000000", "5.965"]);
  });

  test("uses the ART day, not the UTC one", () => {
    const body = `[{"series_id":${SERIES_ID},"timestart":"2017-01-01T01:00:00.000Z","valor":3.10}]`;

    expect(readSeriesBody(body, SERIES_ID).readings[0]?.date).toBe("2016-12-31");
  });
});

describe("the peak of each year", () => {
  test("a reading over 1 m above both neighbours is left out and recorded", () => {
    const catalog = catalogOf([
      ["2017-03-27", "3.60"],
      ["2017-03-28", "3.60"],
      ["2017-03-28", "6.59"],
      ["2017-03-29", "3.52"],
      ["2018-01-01", "2.00"],
    ]);

    expect(peakOf(catalog, 2017)).toMatchObject({ centimeters: 360, date: "2017-03-28" });
    expect(catalog.discarded).toEqual([{ date: "2017-03-28", centimeters: 659 }]);
  });

  test("a fast flood that stays high on one side is kept", () => {
    const catalog = catalogOf([
      ["2017-03-27", "3.60"],
      ["2017-03-28", "6.59"],
      ["2017-03-29", "5.70"],
      ["2018-01-01", "2.00"],
    ]);

    expect(peakOf(catalog, 2017)?.centimeters).toBe(659);
    expect(catalog.discarded).toEqual([]);
  });

  test("a reading with no close neighbour to compare with is kept", () => {
    const catalog = catalogOf([
      ["2017-03-20", "3.60"],
      ["2017-03-28", "6.59"],
      ["2017-03-29", "3.52"],
      ["2018-01-01", "2.00"],
    ]);

    expect(peakOf(catalog, 2017)?.centimeters).toBe(659);
  });

  test("a year is incomplete only when its longest gap is over the limit", () => {
    const catalog = catalogOf([
      ...yearWithGap(2015, MAX_GAP_DAYS),
      ...yearWithGap(2016, MAX_GAP_DAYS + 1),
      ["2018-01-01", "2.00"],
    ]);

    expect(peakOf(catalog, 2015)?.incomplete).toBe(false);
    expect(peakOf(catalog, 2016)?.incomplete).toBe(true);
    expect(catalog.missingYears).toEqual([2017]);
    expect(peakOf(catalog, 2018)).toMatchObject({ inProgress: true, incomplete: false });
  });
});

test("a city qualifies from the minimum of closed years without a long gap", () => {
  const complete = Array.from({ length: MIN_COMPLETE_YEARS }, (_, index) => 2000 + index);
  const inProgress = ["2010-01-01", "2.00"];

  const enough = catalogOf([...complete.flatMap((year) => yearWithGap(year, 0)), inProgress]);
  const short = catalogOf([
    ...complete.slice(1).flatMap((year) => yearWithGap(year, 0)),
    inProgress,
  ]);

  expect(qualifies(enough)).toBe(true);
  expect(qualifies(short)).toBe(false);
});

function catalogOf(rows) {
  const { readings } = readSeriesBody(seriesBody(rows), SERIES_ID);
  return buildCatalog({ readings, seriesId: SERIES_ID, source: "INA" });
}

function peakOf(catalog, year) {
  return catalog.peaks.find((peak) => peak.year === year);
}

function yearWithGap(year, gapDays) {
  const start = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year + 1, 0, 1) - start) / MS_PER_DAY;
  const rows = [];
  for (let day = gapDays; day < days; day += 1) {
    rows.push([new Date(start + day * MS_PER_DAY).toISOString().slice(0, 10), "3.00"]);
  }
  return rows;
}

function seriesBody(rows) {
  const items = rows.map(
    ([date, valor]) =>
      `{"series_id":${SERIES_ID},"timestart":"${date}T12:00:00.000Z","valor":${valor}}`,
  );
  return `[${items.join(",")}]`;
}
