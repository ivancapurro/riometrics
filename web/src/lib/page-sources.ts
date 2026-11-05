import { upstreamGaugeOf } from "./cities";
import { SATELLITE_SOURCES_LINE, UPSTREAM_SOURCE_LEAD } from "./constants";
import type { EnsoCardView } from "./enso-copy";
import { forecastSourceText } from "./forecast-view";
import { formatHistorySource } from "./history-copy";
import { formatReferenceLevelsLine } from "./reference-levels";
import { satelliteViewFor } from "./satellite";
import type { SatelliteManifest } from "./satellite-data";
import { glossaryLinesFor } from "./siglas";
import type { City } from "./types";

/** The glossary lines for the siglas this city's page shows, then the satellite credit if it has one. */
export function pageSourceLines(
  city: City,
  enso: EnsoCardView | null,
  satelliteManifest: SatelliteManifest,
): string[] {
  return [
    ...glossaryLinesFor(pageSourceTexts(city, enso)),
    ...satelliteSourceLines(city, satelliteManifest),
  ];
}

function satelliteSourceLines(city: City, satelliteManifest: SatelliteManifest): string[] {
  return satelliteViewFor(city, satelliteManifest) === null ? [] : [SATELLITE_SOURCES_LINE];
}

function pageSourceTexts(city: City, enso: EnsoCardView | null): string[] {
  return [
    formatHistorySource(city),
    formatReferenceLevelsLine(city.levels),
    forecastSourceText(city),
    upstreamSourceText(city),
    enso?.sourceLine ?? null,
  ].filter(isText);
}

function upstreamSourceText(city: City): string | null {
  return upstreamGaugeOf(city) === null ? null : UPSTREAM_SOURCE_LEAD;
}

function isText(value: string | null): value is string {
  return value !== null;
}
