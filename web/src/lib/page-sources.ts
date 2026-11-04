import { upstreamGaugeOf } from "./cities";
import { climateOutlookTexts } from "./climate-outlook";
import { UPSTREAM_SOURCE_LEAD } from "./constants";
import { forecastSourceText } from "./forecast-view";
import { formatHistorySource } from "./history-copy";
import { formatReferenceLevelsLine } from "./reference-levels";
import { glossaryLinesFor } from "./siglas";
import type { City } from "./types";

/** The glossary lines for the siglas this city's page shows, in glossary order. */
export function pageSourceLines(city: City): string[] {
  return glossaryLinesFor(pageSourceTexts(city));
}

function pageSourceTexts(city: City): string[] {
  return [
    formatHistorySource(city),
    formatReferenceLevelsLine(city.levels),
    forecastSourceText(city),
    upstreamSourceText(city),
    ...climateOutlookTexts(),
  ].filter(isText);
}

function upstreamSourceText(city: City): string | null {
  return upstreamGaugeOf(city) === null ? null : UPSTREAM_SOURCE_LEAD;
}

function isText(value: string | null): value is string {
  return value !== null;
}
