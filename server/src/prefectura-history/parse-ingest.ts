import { INGEST_MAX_FUTURE_SKEW_MS, PREFECTURA_STATION_ALLOWLIST } from "../constants.js";
import { PrefecturaParseError } from "../errors.js";
import {
  assertStationsRowCount,
  extractAllRows,
  matchesStationRow,
  parseHeightText,
  parseObservedAtText,
  parseVariationMeters,
} from "../parse-prefectura.js";
import type { PrefecturaStationSpec } from "../types.js";
import type { PrefecturaIngestRow, PrefecturaTrend } from "./types.js";

function extractCellByLabel(rowHtml: string, labelPattern: string): string | null {
  const regex = new RegExp(`<td[^>]*data-label="${labelPattern}"[^>]*>([\\s\\S]*?)<\\/td>`, "i");
  const match = rowHtml.match(regex);
  return match?.[1] ? match[1].replace(/<[^>]*>/g, "").trim() : null;
}

function parseTrend(rowHtml: string): PrefecturaTrend | null {
  const raw = extractCellByLabel(rowHtml, "Estado:");
  if (!raw) {
    return null;
  }
  const upper = raw.toUpperCase();
  if (upper.includes("CRECE")) {
    return "CRECE";
  }
  if (upper.includes("BAJA")) {
    return "BAJA";
  }
  if (upper.includes("ESTAC")) {
    return "ESTACIONARIO";
  }
  return null;
}

function parseOptionalLevel(rowHtml: string, labelPattern: string): number | null {
  const raw = extractCellByLabel(rowHtml, labelPattern);
  if (!raw || raw === "-") {
    return null;
  }
  try {
    return parseHeightText(raw);
  } catch (error) {
    if (error instanceof PrefecturaParseError) {
      return null;
    }
    throw error;
  }
}

function isWithinFutureSkew(observedAtIso: string, now: Date): boolean {
  const observedMs = Date.parse(observedAtIso);
  if (!Number.isFinite(observedMs)) {
    return false;
  }
  return observedMs - now.getTime() <= INGEST_MAX_FUTURE_SKEW_MS;
}

function parseReadingPair(
  heightRaw: string | null,
  dateRaw: string | null,
  now: Date,
): { heightM: number; observedAtIso: string } | null {
  if (!heightRaw || !dateRaw) {
    return null;
  }
  try {
    const heightM = parseHeightText(heightRaw);
    const observedAtIso = parseObservedAtText(dateRaw);
    if (!isWithinFutureSkew(observedAtIso, now)) {
      return null;
    }
    return { heightM, observedAtIso };
  } catch (error) {
    if (error instanceof PrefecturaParseError) {
      return null;
    }
    throw error;
  }
}

function buildCurrentIngestRow(
  rowHtml: string,
  spec: PrefecturaStationSpec,
  reading: { heightM: number; observedAtIso: string },
): PrefecturaIngestRow {
  return {
    stationSlug: spec.slug,
    prefecturaId: spec.prefecturaId,
    observedAtIso: reading.observedAtIso,
    heightM: reading.heightM,
    variationM: parseVariationMeters(rowHtml),
    trend: parseTrend(rowHtml),
    alertLevelM: parseOptionalLevel(rowHtml, "Alerta:"),
    evacuationLevelM: parseOptionalLevel(rowHtml, "Evacuaci[oó]n:"),
  };
}

function buildPreviousIngestRow(
  spec: PrefecturaStationSpec,
  reading: { heightM: number; observedAtIso: string },
): PrefecturaIngestRow {
  return {
    stationSlug: spec.slug,
    prefecturaId: spec.prefecturaId,
    observedAtIso: reading.observedAtIso,
    heightM: reading.heightM,
    variationM: null,
    trend: null,
    alertLevelM: null,
    evacuationLevelM: null,
  };
}

function extractStationIngestRows(
  rowHtml: string,
  spec: PrefecturaStationSpec,
  now: Date,
): PrefecturaIngestRow[] {
  const results: PrefecturaIngestRow[] = [];
  const current = parseReadingPair(
    extractCellByLabel(rowHtml, "Ultimo Registro:"),
    extractCellByLabel(rowHtml, "Fecha Hora:"),
    now,
  );
  if (current) {
    results.push(buildCurrentIngestRow(rowHtml, spec, current));
  }

  const previous = parseReadingPair(
    extractCellByLabel(rowHtml, "Registro Anterior:"),
    extractCellByLabel(rowHtml, "Fecha Anterior:"),
    now,
  );
  if (previous && previous.observedAtIso !== current?.observedAtIso) {
    results.push(buildPreviousIngestRow(spec, previous));
  }

  return results;
}

export function parsePrefecturaIngestHtml(html: string, now: Date): PrefecturaIngestRow[] {
  const rows = extractAllRows(html);
  assertStationsRowCount(rows.length);

  const deduped = new Map<string, PrefecturaIngestRow>();
  for (const spec of Object.values(PREFECTURA_STATION_ALLOWLIST)) {
    const matching = rows.filter((row) => matchesStationRow(row, spec));
    if (matching.length !== 1 || !matching[0]) {
      continue;
    }
    for (const item of extractStationIngestRows(matching[0], spec, now)) {
      const key = `${item.stationSlug}\0${item.observedAtIso}`;
      if (!deduped.has(key)) {
        deduped.set(key, item);
      }
    }
  }

  if (deduped.size === 0) {
    throw new PrefecturaParseError("No valid allowlisted stations found");
  }

  return [...deduped.values()];
}
