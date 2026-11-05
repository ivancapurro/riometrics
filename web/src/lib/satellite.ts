import {
  SATELLITE_CLOUD_TEXT,
  SATELLITE_IMAGE_ALT_LEAD,
  SATELLITE_LABEL_SEPARATOR,
  SATELLITE_LATEST_LABEL,
  SATELLITE_NORMAL_LABEL,
  SATELLITE_RIVER_LABEL,
  SATELLITE_SOURCE_LEAD,
  SATELLITE_SUBTITLE,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import {
  SATELLITE_CITIES,
  SATELLITE_REFERENCE_MONTH,
  type SatelliteCityData,
} from "./satellite-data";
import { imagePercent, isInsideImage } from "./satellite-geo";
import type { City } from "./types";

export type SatelliteImageView = {
  date: string;
  title: string;
  summary: string;
  imagePath: string;
  worldviewUrl: string;
  alt: string;
};

/** A place on the image, in percent of its width and height. */
export type SatelliteMarker = {
  name: string;
  x: number;
  y: number;
};

export type SatelliteView = {
  lead: string;
  compareLabel: string;
  latest: SatelliteImageView;
  normal: SatelliteImageView;
  normalMonthLabel: string;
  normalMedianText: string;
  seriesId: number;
  pins: readonly SatelliteMarker[];
  riverLabel: SatelliteMarker;
  sourceLine: string;
};

const MONTH_LABELS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

/** The satellite section of a city, or null when the city has no pair. */
export function satelliteViewFor(city: City): SatelliteView | null {
  const data = satelliteCityFor(city.slug);
  if (data === null) {
    return null;
  }
  return buildView(data, city.name);
}

function satelliteCityFor(citySlug: string): SatelliteCityData | null {
  for (const city of SATELLITE_CITIES) {
    if (city.slug === citySlug) {
      return city;
    }
  }
  return null;
}

function buildView(city: SatelliteCityData, cityName: string): SatelliteView {
  const latestHeightText = formatHeightMeters(city.latest.heightCm);
  const normal = normalForMonth(city);
  const normalHeightText = formatHeightMeters(normal.heightCm);
  return {
    lead: SATELLITE_SUBTITLE,
    compareLabel: satelliteCompareLabel(city.latest.date, normal.date),
    latest: imageView({
      image: city.latest,
      title: SATELLITE_LATEST_LABEL,
      summary: satelliteSummaryText(city.latest.date, latestHeightText, city.latest.cloudy),
      cityName,
      placeLine: city.placeLine,
      heightText: latestHeightText,
    }),
    normal: imageView({
      image: normal,
      title: SATELLITE_NORMAL_LABEL,
      summary: satelliteSummaryText(normal.date, normalHeightText),
      cityName,
      placeLine: city.placeLine,
      heightText: normalHeightText,
    }),
    normalMonthLabel: monthLabelFor(normal.month),
    normalMedianText: formatHeightMeters(normal.medianCm),
    seriesId: city.seriesId,
    pins: visiblePins(city),
    riverLabel: { name: SATELLITE_RIVER_LABEL, ...imagePercent(city.bbox, city.riverLabelAt) },
    sourceLine: `${SATELLITE_SOURCE_LEAD} ${city.seriesId}`,
  };
}

function normalForMonth(city: SatelliteCityData) {
  const entry = city.normals.find((item) => item.month === SATELLITE_REFERENCE_MONTH);
  if (entry === undefined) {
    throw new Error(`Missing normal reference for ${city.slug} month ${SATELLITE_REFERENCE_MONTH}`);
  }
  return entry;
}

function monthLabelFor(month: number): string {
  switch (month) {
    case 1:
      return MONTH_LABELS_ES[0];
    case 2:
      return MONTH_LABELS_ES[1];
    case 3:
      return MONTH_LABELS_ES[2];
    case 4:
      return MONTH_LABELS_ES[3];
    case 5:
      return MONTH_LABELS_ES[4];
    case 6:
      return MONTH_LABELS_ES[5];
    case 7:
      return MONTH_LABELS_ES[6];
    case 8:
      return MONTH_LABELS_ES[7];
    case 9:
      return MONTH_LABELS_ES[8];
    case 10:
      return MONTH_LABELS_ES[9];
    case 11:
      return MONTH_LABELS_ES[10];
    case 12:
      return MONTH_LABELS_ES[11];
    default:
      throw new Error(`Unexpected month ${month}`);
  }
}

type ImageInput = {
  image: {
    date: string;
    imagePath: string;
    worldviewUrl: string;
  };
  title: string;
  summary: string;
  cityName: string;
  placeLine: string;
  heightText: string;
};

function imageView(input: ImageInput): SatelliteImageView {
  const { image, title, summary, cityName, placeLine, heightText } = input;
  return {
    date: image.date,
    title,
    summary,
    imagePath: image.imagePath,
    worldviewUrl: image.worldviewUrl,
    alt: `${SATELLITE_IMAGE_ALT_LEAD} ${placeLine}, ${image.date}. Altura en ${cityName}: ${heightText}.`,
  };
}

export function satelliteSummaryText(date: string, heightText: string, cloudy = false): string {
  return `${date}${SATELLITE_LABEL_SEPARATOR}${heightText}${cloudy ? `${SATELLITE_LABEL_SEPARATOR}${SATELLITE_CLOUD_TEXT}` : ""}`;
}

export function satelliteCompareLabel(latestDate: string, normalDate: string): string {
  return `Comparar la última imagen del ${latestDate} con el nivel normal del ${normalDate}`;
}

export function satelliteFooterText(
  monthLabel: string,
  medianText: string,
  seriesId: number,
): string {
  return `Última imagen: la más reciente sin nubes. Nivel normal: un día con altura cerca de la mediana de ${monthLabel} (${medianText}, 1996–2025). NASA Worldview · ${SATELLITE_SOURCE_LEAD} ${seriesId}.`;
}

function visiblePins(city: SatelliteCityData): SatelliteMarker[] {
  return city.pins.map((spot) => markerFor(city, spot)).filter((marker) => isInsideImage(marker));
}

function markerFor(
  city: SatelliteCityData,
  spot: SatelliteCityData["pins"][number],
): SatelliteMarker {
  return { name: spot.name, ...imagePercent(city.bbox, spot.at) };
}
