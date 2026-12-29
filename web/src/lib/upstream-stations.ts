import { formatArtStamp } from "./art-time";
import {
  CENTIMETERS_PER_METER,
  LEVEL_MIN_METERS,
  PREFECTURA_VARIATION_MAX_ABS_METERS,
  UPSTREAM_ARROW_DOWN_LABEL,
  UPSTREAM_ARROW_STEADY_LABEL,
  UPSTREAM_ARROW_UP_LABEL,
  UPSTREAM_GAUGE_MAX_METERS,
} from "./constants";
import { PrefecturaError } from "./errors";
import { formatHeightMeters } from "./height-centimeters";
import { isRecord, parseObservedAtArt } from "./prefectura";

export type UpstreamEstado = "CRECE" | "BAJA" | "ESTACIONARIO";

export type UpstreamArrow = "up" | "down" | "steady";

export type UpstreamGaugeReading = {
  heightM: number | null;
  estado: UpstreamEstado;
  variationM: number | null;
  observedAt: Date | null;
};

export type UpstreamStationView = {
  slug: string;
  name: string;
  heightLabel: string | null;
  arrow: UpstreamArrow;
  arrowLabel: string;
  variationLabel: string | null;
  timeLabel: string | null;
  observedAtIso: string | null;
};

type UpstreamStationRef = {
  slug: string;
  name: string;
};

const ESTADOS: readonly UpstreamEstado[] = ["CRECE", "BAJA", "ESTACIONARIO"];
const FLOAT_EPSILON = 1e-9;
const POSITIVE_SIGN = "+";

/** Farthest upstream first, so the list reads toward the selected city. */
const UPSTREAM_STATIONS: Readonly<Record<string, readonly UpstreamStationRef[]>> = {
  "paso-de-la-patria": [
    station("andresito", "Andresito"),
    station("iguazu", "Iguazú"),
    station("posadas", "Posadas"),
    station("ituzaingo", "Ituzaingó"),
    station("ita-ibate", "Itá Ibaté"),
    station("itati", "Itatí"),
  ],
  corrientes: [
    station("andresito", "Andresito"),
    station("iguazu", "Iguazú"),
    station("posadas", "Posadas"),
    station("ituzaingo", "Ituzaingó"),
    station("ita-ibate", "Itá Ibaté"),
    station("itati", "Itatí"),
    station("paso-de-la-patria", "Paso de la Patria"),
  ],
  barranqueras: [
    station("andresito", "Andresito"),
    station("iguazu", "Iguazú"),
    station("itati", "Itatí"),
    station("paso-de-la-patria", "Paso de la Patria"),
    station("corrientes", "Corrientes"),
  ],
  goya: [
    station("andresito", "Andresito"),
    station("iguazu", "Iguazú"),
    station("corrientes", "Corrientes"),
    station("empedrado", "Empedrado"),
    station("bella-vista", "Bella Vista"),
  ],
  parana: [
    station("andresito", "Andresito"),
    station("iguazu", "Iguazú"),
    station("goya", "Goya"),
    station("la-paz", "La Paz"),
    station("hernandarias", "Hernandarias"),
  ],
  "santa-fe": [
    station("andresito", "Andresito"),
    station("iguazu", "Iguazú"),
    station("la-paz", "La Paz"),
    station("hernandarias", "Hernandarias"),
    station("parana", "Paraná"),
  ],
  rosario: [
    station("andresito", "Andresito"),
    station("iguazu", "Iguazú"),
    station("parana", "Paraná"),
    station("diamante", "Diamante"),
    station("san-lorenzo", "San Lorenzo"),
  ],
  formosa: [station("pilcomayo", "Pilcomayo"), station("bouvier", "Bouvier")],
  "santo-tome": [
    station("el-soberbio", "El Soberbio"),
    station("san-javier", "San Javier"),
    station("garruchos", "Garruchos"),
  ],
  "paso-de-los-libres": [
    station("santo-tome", "Santo Tomé"),
    station("alvear", "Alvear"),
    station("yapeyu", "Yapeyú"),
  ],
  concordia: [
    station("paso-de-los-libres", "Paso de los Libres"),
    station("federacion", "Federación"),
    station("salto-grande", "Salto Grande"),
  ],
  "concepcion-del-uruguay": [station("concordia", "Concordia"), station("colon", "Colón")],
  gualeguaychu: [
    station("concordia", "Concordia"),
    station("concepcion-del-uruguay", "Concepción del Uruguay"),
  ],
};

/** The Paraguay down to its mouth, farthest first. It is not upstream of Paso de la Patria. */
const PARAGUAY_STATIONS: readonly UpstreamStationRef[] = [
  station("formosa", "Formosa"),
  station("puerto-bermejo", "Puerto Bermejo"),
  station("las-palmas", "Las Palmas"),
  station("isla-del-cerrito", "Isla del Cerrito"),
];

/** Cities next to the confluence, where the level depends on both rivers. */
const CONFLUENCE_CITY_SLUGS: readonly string[] = ["paso-de-la-patria", "corrientes"];

export function upstreamStationSlugs(citySlug: string): readonly string[] {
  return (UPSTREAM_STATIONS[citySlug] ?? []).map((item) => item.slug);
}

export function upstreamStationsFor(
  citySlug: string,
  gauges: Readonly<Record<string, UpstreamGaugeReading>>,
): UpstreamStationView[] {
  return stationViews(UPSTREAM_STATIONS[citySlug] ?? [], gauges);
}

/** Empty for a city away from the confluence of the Paraná and the Paraguay. */
export function paraguayStationsFor(
  citySlug: string,
  gauges: Readonly<Record<string, UpstreamGaugeReading>>,
): UpstreamStationView[] {
  return CONFLUENCE_CITY_SLUGS.includes(citySlug) ? stationViews(PARAGUAY_STATIONS, gauges) : [];
}

function stationViews(
  listed: readonly UpstreamStationRef[],
  gauges: Readonly<Record<string, UpstreamGaugeReading>>,
): UpstreamStationView[] {
  const views: UpstreamStationView[] = [];
  for (const item of listed) {
    const gauge = gauges[item.slug];
    if (gauge === undefined) {
      continue;
    }
    views.push(stationView(item, gauge));
  }
  return views;
}

export function parseUpstreamGauges(
  payload: unknown,
): Readonly<Record<string, UpstreamGaugeReading>> {
  if (!isRecord(payload) || !isRecord(payload.gauges)) {
    return {};
  }
  const gauges: Record<string, UpstreamGaugeReading> = {};
  for (const [slug, entry] of Object.entries(payload.gauges)) {
    const parsed = parseGaugeEntry(entry);
    if (parsed !== null) {
      gauges[slug] = parsed;
    }
  }
  return gauges;
}

function station(slug: string, name: string): UpstreamStationRef {
  return { slug, name };
}

function stationView(item: UpstreamStationRef, gauge: UpstreamGaugeReading): UpstreamStationView {
  const arrow = arrowOf(gauge.estado);
  return {
    slug: item.slug,
    name: item.name,
    heightLabel: heightLabel(gauge.heightM),
    arrow: arrow.arrow,
    arrowLabel: arrow.label,
    variationLabel: variationLabel(gauge.variationM),
    timeLabel: gauge.observedAt === null ? null : formatArtStamp(gauge.observedAt),
    observedAtIso: gauge.observedAt === null ? null : gauge.observedAt.toISOString(),
  };
}

function heightLabel(meters: number | null): string | null {
  if (meters === null) {
    return null;
  }
  return formatHeightMeters(normalizedCentimeters(meters));
}

function arrowOf(estado: UpstreamEstado): { arrow: UpstreamArrow; label: string } {
  switch (estado) {
    case "CRECE":
      return { arrow: "up", label: UPSTREAM_ARROW_UP_LABEL };
    case "BAJA":
      return { arrow: "down", label: UPSTREAM_ARROW_DOWN_LABEL };
    case "ESTACIONARIO":
      return { arrow: "steady", label: UPSTREAM_ARROW_STEADY_LABEL };
    default: {
      const exhaustive: never = estado;
      return exhaustive;
    }
  }
}

function variationLabel(meters: number | null): string | null {
  if (meters === null) {
    return null;
  }
  const centimeters = normalizedCentimeters(meters);
  const text = formatHeightMeters(centimeters);
  return centimeters > 0 ? `${POSITIVE_SIGN}${text}` : text;
}

function normalizedCentimeters(meters: number): number {
  const centimeters = Math.round(meters * CENTIMETERS_PER_METER);
  return Object.is(centimeters, -0) ? 0 : centimeters;
}

function parseGaugeEntry(entry: unknown): UpstreamGaugeReading | null {
  if (!isRecord(entry) || !isEstado(entry.estado)) {
    return null;
  }
  return {
    heightM: parseGaugeHeight(entry.height_m),
    estado: entry.estado,
    variationM: parseVariation(entry.variation_m),
    observedAt: parseObserved(entry.observed_at_art),
  };
}

function parseGaugeHeight(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  if (value < LEVEL_MIN_METERS || value > UPSTREAM_GAUGE_MAX_METERS || !hasMaxTwoDecimals(value)) {
    return null;
  }
  return Object.is(value, -0) ? 0 : value;
}

function isEstado(value: unknown): value is UpstreamEstado {
  return ESTADOS.some((estado) => estado === value);
}

function parseVariation(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  if (Math.abs(value) > PREFECTURA_VARIATION_MAX_ABS_METERS || !hasMaxTwoDecimals(value)) {
    return null;
  }
  return Object.is(value, -0) ? 0 : value;
}

function hasMaxTwoDecimals(value: number): boolean {
  const restored = Math.round(value * CENTIMETERS_PER_METER) / CENTIMETERS_PER_METER;
  return Math.abs(value - restored) < FLOAT_EPSILON;
}

function parseObserved(value: unknown): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  try {
    return parseObservedAtArt(value);
  } catch (error) {
    if (error instanceof PrefecturaError) {
      return null;
    }
    throw error;
  }
}
