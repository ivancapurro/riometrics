import { describe, expect, test } from "vitest";
import {
  type ForecastHour,
  forecastBands,
  forecastCorrida,
  forecastPayload,
  forecastSeries,
  readForecastFixture,
  readParaguayForecastFixture,
} from "../test/builders";
import { InaPayloadError } from "./errors";
import { parseTabpronoCentral, parseTabpronoParaguay } from "./forecast-tabprono";

const OLDER_EMISSION = "2026-10-23T03:00:00.000Z";
const NEWER_EMISSION = "2026-10-30T03:00:00.000Z";
const NOVEMBER_3 = "2026-11-03T03:00:00.000Z";
const HOURS: readonly ForecastHour[] = [
  { timestart: NOVEMBER_3, lower: 6.4, mean: 6.84, upper: 7.3 },
  { timestart: "2026-11-10T03:00:00.000Z", lower: 5.1, mean: 5.57, upper: 6 },
];

test("the real INA fixture parses to its emission date and its points", () => {
  const run = parseTabpronoCentral(readForecastFixture());

  expect(run).toEqual({
    issuedDate: "2026-10-30",
    points: [
      { date: "2026-10-30", lowerCm: 735, meanCm: 735, upperCm: 735 },
      { date: "2026-11-03", lowerCm: 640, meanCm: 684, upperCm: 730 },
      { date: "2026-11-10", lowerCm: 510, meanCm: 557, upperCm: 600 },
    ],
  });
});

test("with two runs out of order the newest forecast_date wins", () => {
  const older = forecastCorrida(OLDER_EMISSION, forecastBands(HOURS.slice(0, 1)));
  const newer = forecastCorrida(NEWER_EMISSION, forecastBands(HOURS));
  const text = forecastPayload([newer, null, older]);

  const run = parseTabpronoCentral(text);

  expect(run.issuedDate).toBe("2026-10-30");
  expect(run.points.map((point) => point.date)).toEqual(["2026-11-03", "2026-11-10"]);
});

test("a value of 6.84 m is kept as 684 cm without correction", () => {
  const text = forecastPayload([forecastCorrida(NEWER_EMISSION, forecastBands(HOURS))]);

  const [point] = parseTabpronoCentral(text).points;

  expect(point?.meanCm).toBe(684);
});

test("the range limits are accepted", () => {
  const edges: ForecastHour[] = [
    { timestart: "2026-11-03T03:00:00.000Z", lower: -2, mean: -2, upper: 15 },
  ];
  const text = forecastPayload([forecastCorrida(NEWER_EMISSION, forecastBands(edges))]);

  const [point] = parseTabpronoCentral(text).points;

  expect(point).toEqual({ date: "2026-11-03", lowerCm: -200, meanCm: -200, upperCm: 1500 });
});

test.each([
  ["the JSON is broken", "[{"],
  ["the payload is not an array", '{"corrida":{}}'],
  ["no item has a corrida", forecastPayload([null])],
  ["the corrida is not an object", '[{"corrida":"x"}]'],
  ["the corrida has no forecast_date", '[{"corrida":{"series":[]}}]'],
  ["the medio series is missing", missingSeriesPayload("medio")],
  ["a point has no superior value", pointWithoutSuperiorPayload()],
  ["a value is above the range", payloadWithMean(15.01)],
  ["a value is below the range", payloadWithMean(-2.01)],
  ["a value is not a number", payloadWithMean("6.84")],
])("when %s the parser throws InaPayloadError", (_label, text) => {
  expect(() => parseTabpronoCentral(text)).toThrow(InaPayloadError);
});

function missingSeriesPayload(qualifier: string): string {
  const series = forecastBands(HOURS).filter((item) => item.qualifier !== qualifier);
  return forecastPayload([forecastCorrida(NEWER_EMISSION, series)]);
}

function pointWithoutSuperiorPayload(): string {
  const series = forecastBands(HOURS).map((item) =>
    item.qualifier === "superior" ? forecastSeries("superior", item.pronosticos.slice(1)) : item,
  );
  return forecastPayload([forecastCorrida(NEWER_EMISSION, series)]);
}

function payloadWithMean(mean: number | string): string {
  const hour: ForecastHour = { timestart: NOVEMBER_3, lower: 1, mean: 1, upper: 2 };
  const series = forecastBands([hour]).map((item) =>
    item.qualifier === "medio"
      ? forecastSeries("medio", [{ timestart: hour.timestart, valor: mean }])
      : item,
  );
  return forecastPayload([forecastCorrida(NEWER_EMISSION, series)]);
}

test("a run of another model in the same payload is ignored, not read", () => {
  const items = JSON.parse(
    forecastPayload([forecastCorrida(NEWER_EMISSION, forecastBands(HOURS))]),
  );
  items.push({
    id: 312,
    nombre: "tabprono_paraguay",
    corrida: { forecast_date: "2026-11-30T03:00:00.000Z", series: [] },
  });

  const run = parseTabpronoCentral(JSON.stringify(items));

  expect(run.issuedDate).toBe("2026-10-30");
});

describe("parseTabpronoParaguay", () => {
  test("the real Puerto Formosa fixture parses its 8 days from the main series", () => {
    const run = parseTabpronoParaguay(readParaguayForecastFixture());

    expect(run.issuedDate).toBe("2026-11-03");
    expect(run.points).toHaveLength(8);
    expect(run.points[0]).toEqual({ date: "2026-11-04", lowerCm: 550, meanCm: 557, upperCm: 565 });
    expect(run.points[7]).toEqual({ date: "2026-11-11", lowerCm: 488, meanCm: 546, upperCm: 604 });
  });

  test("a payload without the main series is refused", () => {
    const text = removeSeries(readParaguayForecastFixture(), "main");

    expect(() => parseTabpronoParaguay(text)).toThrow(InaPayloadError);
  });

  test("a tabprono_central payload is refused, because it has no main series", () => {
    expect(() => parseTabpronoParaguay(readForecastFixture())).toThrow(InaPayloadError);
  });

  test("a tabprono_paraguay payload is refused by the central parser", () => {
    expect(() => parseTabpronoCentral(readParaguayForecastFixture())).toThrow(InaPayloadError);
  });
});

function removeSeries(text: string, qualifier: string): string {
  const payload = JSON.parse(text) as { corrida: { series: { qualifier: string }[] } }[];
  for (const item of payload) {
    item.corrida.series = item.corrida.series.filter((series) => series.qualifier !== qualifier);
  }
  return JSON.stringify(payload);
}
