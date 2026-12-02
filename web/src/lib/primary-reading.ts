import { MS_PER_HOUR, PRIMARY_SOURCE_TIE_HOURS } from "./constants";
import type { PrefecturaReading } from "./prefectura";
import { buildPrefecturaPageView } from "./river-page-view";
import type { City, PrimarySource, RiverPageView } from "./types";

const PRIMARY_SOURCE_TIE_MS = PRIMARY_SOURCE_TIE_HOURS * MS_PER_HOUR;

export type ResolvePrimaryViewInput = {
  inaView: RiverPageView;
  prefectura: PrefecturaReading | null;
  city: City;
  now: Date;
};

export function selectPrimarySource(
  inaInstant: Date | null,
  prefecturaInstant: Date | null,
): PrimarySource | null {
  const inaMs = validTimeMs(inaInstant);
  const prefecturaMs = validTimeMs(prefecturaInstant);
  if (inaMs === null && prefecturaMs === null) {
    return null;
  }
  if (inaMs === null) {
    return "prefectura";
  }
  if (prefecturaMs === null) {
    return "ina";
  }
  return prefecturaMs - inaMs >= PRIMARY_SOURCE_TIE_MS ? "prefectura" : "ina";
}

export function resolvePrimaryRiverView(input: ResolvePrimaryViewInput): RiverPageView {
  const { inaView, prefectura, city, now } = input;
  if (inaView.kind === "loading") {
    return inaView;
  }
  const inaInstant = inaView.kind === "reading" ? inaView.observedAt : null;
  const selected = selectPrimarySource(inaInstant, prefectura?.observedAt ?? null);
  if (selected === "prefectura" && prefectura !== null) {
    const inaTrendLine = inaView.kind === "reading" ? inaView.trendLine : null;
    return buildPrefecturaPageView({ reading: prefectura, city, now, inaTrendLine });
  }
  return inaView;
}

function validTimeMs(instant: Date | null): number | null {
  if (instant === null) {
    return null;
  }
  const ms = instant.getTime();
  return Number.isFinite(ms) ? ms : null;
}
