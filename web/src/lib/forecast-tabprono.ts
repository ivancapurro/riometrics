import { artCalendarDate } from "./art-time";
import { CENTIMETERS_PER_METER, LEVEL_MAX_CM, LEVEL_MIN_CM } from "./constants";
import { InaPayloadError } from "./errors";
import type { ForecastPoint, ForecastRun } from "./types";
import { toUtcIso } from "./utc-instant";

type RawRecord = Record<string, unknown>;
type Emission = { issuedAt: string; series: readonly unknown[] };
type Band = ReadonlyMap<string, number>;
type Bands = { lower: Band; mean: Band; upper: Band };
type Qualifiers = { lower: string; mean: string; upper: string };
type TabpronoFormat = { name: string; qualifiers: Qualifiers };

/** Corrida tabprono_central: Corrientes a Rosario, 14 días (hoy, +7, +14). */
const CENTRAL_FORMAT: TabpronoFormat = {
  name: "tabprono_central",
  qualifiers: { lower: "inferior", mean: "medio", upper: "superior" },
};
/** Corrida tabprono_paraguay: Puerto Formosa, 8 días. El valor central es "main". */
const PARAGUAY_FORMAT: TabpronoFormat = {
  name: "tabprono_paraguay",
  qualifiers: { lower: "inferior", mean: "main", upper: "superior" },
};

export function parseTabpronoCentral(text: string): ForecastRun {
  return parseTabprono(text, CENTRAL_FORMAT);
}

export function parseTabpronoParaguay(text: string): ForecastRun {
  return parseTabprono(text, PARAGUAY_FORMAT);
}

function parseTabprono(text: string, format: TabpronoFormat): ForecastRun {
  const emission = newestEmission(parseCalibrados(text), format.name);
  return {
    issuedDate: artCalendarDate(new Date(emission.issuedAt)),
    points: buildPoints(readBands(emission.series, format.qualifiers)),
  };
}

function parseCalibrados(text: string): readonly unknown[] {
  const payload = parseJson(text);
  if (!Array.isArray(payload)) {
    throw new InaPayloadError("INA forecast payload must be an array");
  }
  return payload;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new InaPayloadError("INA forecast was not valid JSON", error);
  }
}

function newestEmission(calibrados: readonly unknown[], name: string): Emission {
  const emissions = calibrados
    .filter((item) => isNamed(item, name))
    .map(emissionOf)
    .filter(isEmission);
  if (emissions.length === 0) {
    throw new InaPayloadError("INA forecast has no corrida");
  }
  return emissions.reduce((newest, candidate) =>
    candidate.issuedAt > newest.issuedAt ? candidate : newest,
  );
}

function isNamed(item: unknown, name: string): boolean {
  return isRecord(item) && item.nombre === name;
}

function emissionOf(item: unknown): Emission | null {
  const corrida = corridaOf(item);
  if (corrida === null) {
    return null;
  }
  return {
    issuedAt: instantOf(corrida.forecast_date, "forecast_date"),
    series: seriesOf(corrida.series),
  };
}

function corridaOf(item: unknown): RawRecord | null {
  if (!isRecord(item)) {
    throw new InaPayloadError("INA forecast item must be an object");
  }
  if (item.corrida === null || item.corrida === undefined) {
    return null;
  }
  if (!isRecord(item.corrida)) {
    throw new InaPayloadError("INA forecast corrida must be an object");
  }
  return item.corrida;
}

function seriesOf(value: unknown): readonly unknown[] {
  if (!Array.isArray(value)) {
    throw new InaPayloadError("INA forecast series must be an array");
  }
  return value;
}

function readBands(series: readonly unknown[], qualifiers: Qualifiers): Bands {
  return {
    lower: readBand(series, qualifiers.lower),
    mean: readBand(series, qualifiers.mean),
    upper: readBand(series, qualifiers.upper),
  };
}

function readBand(series: readonly unknown[], qualifier: string): Band {
  const found = series.find((item) => isRecord(item) && item.qualifier === qualifier);
  if (!isRecord(found)) {
    throw new InaPayloadError(`INA forecast has no ${qualifier} series`);
  }
  return new Map(readValues(found.pronosticos));
}

function readValues(value: unknown): [string, number][] {
  if (!Array.isArray(value)) {
    throw new InaPayloadError("INA forecast values must be an array");
  }
  return value.map(readValue);
}

function readValue(item: unknown): [string, number] {
  if (!isRecord(item)) {
    throw new InaPayloadError("INA forecast value must be an object");
  }
  return [instantOf(item.timestart, "timestart"), centimetersOf(item.valor)];
}

function buildPoints(bands: Bands): ForecastPoint[] {
  const points = Array.from(bands.mean, ([instant, meanCm]) => pointAt(instant, meanCm, bands));
  if (points.length === 0) {
    throw new InaPayloadError("INA forecast has no points");
  }
  return points.sort((left, right) => left.date.localeCompare(right.date));
}

function pointAt(instant: string, meanCm: number, bands: Bands): ForecastPoint {
  return {
    date: artCalendarDate(new Date(instant)),
    lowerCm: bandValue(bands.lower, instant, "inferior"),
    meanCm,
    upperCm: bandValue(bands.upper, instant, "superior"),
  };
}

function bandValue(band: Band, instant: string, qualifier: string): number {
  const cm = band.get(instant);
  if (cm === undefined) {
    throw new InaPayloadError(`INA forecast point ${instant} has no ${qualifier} value`);
  }
  return cm;
}

function centimetersOf(valor: unknown): number {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    throw new InaPayloadError("INA forecast value must be a finite number");
  }
  const cm = Math.round(valor * CENTIMETERS_PER_METER);
  if (cm < LEVEL_MIN_CM || cm > LEVEL_MAX_CM) {
    throw new InaPayloadError(`INA forecast value out of range: ${valor}`);
  }
  return cm;
}

function instantOf(value: unknown, field: string): string {
  const instant = typeof value === "string" ? toUtcIso(value) : null;
  if (instant === null) {
    throw new InaPayloadError(`INA forecast ${field} must be an instant with a zone`);
  }
  return instant;
}

function isEmission(value: Emission | null): value is Emission {
  return value !== null;
}

function isRecord(value: unknown): value is RawRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
