import {
  SATELLITE_COMPARE_JOIN,
  SATELLITE_COMPARE_LEAD,
  SATELLITE_DRY_LEAD,
  SATELLITE_DRY_MARK,
  SATELLITE_FLOOD_LEAD,
  SATELLITE_FLOOD_MARK,
  SATELLITE_IMAGE_ALT_LEAD,
  SATELLITE_LABEL_SEPARATOR,
  SATELLITE_LEAD_HIGH_TEXT,
  SATELLITE_LEAD_LOW_TEXT,
  SATELLITE_LEAD_TAIL,
  SATELLITE_RIVER_LABEL,
  SATELLITE_SOURCE_LEAD,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import {
  type MapSpot,
  SATELLITE_PAIRS,
  type SatelliteCityReading,
  type SatellitePair,
  type SatelliteShot,
} from "./satellite-data";
import { imagePercent, isInsideImage } from "./satellite-geo";
import type { City } from "./types";

export type SatelliteImageView = {
  date: string;
  year: string;
  imagePath: string;
  worldviewUrl: string;
  label: string;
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
  dry: SatelliteImageView;
  flood: SatelliteImageView;
  pins: readonly SatelliteMarker[];
  riverLabel: SatelliteMarker;
  sourceLine: string;
};

type PairReading = {
  pair: SatellitePair;
  reading: SatelliteCityReading;
};

type ImageInput = {
  shot: SatelliteShot;
  label: string;
  height: string;
  cityName: string;
  placeLine: string;
};

const YEAR_LENGTH = 4;
/** Keeps each arrow on the same line as its word when the label wraps. */
const NO_BREAK_SPACE = "\u00A0";

/** The satellite section of a city, or null when the city has no pair. */
export function satelliteViewFor(city: City): SatelliteView | null {
  const match = pairReadingFor(city.slug);
  if (match === null) {
    return null;
  }
  return buildView(match, city.name);
}

function pairReadingFor(citySlug: string): PairReading | null {
  for (const pair of SATELLITE_PAIRS) {
    const reading = pair.readings.find((item) => item.citySlug === citySlug);
    if (reading !== undefined) {
      return { pair, reading };
    }
  }
  return null;
}

function buildView({ pair, reading }: PairReading, cityName: string): SatelliteView {
  const dryHeight = formatHeightMeters(reading.dryCm);
  const floodHeight = formatHeightMeters(reading.floodCm);
  return {
    lead: leadText(cityName, pair),
    compareLabel: `${SATELLITE_COMPARE_LEAD} ${pair.dry.date} ${SATELLITE_COMPARE_JOIN} ${pair.flood.date}`,
    dry: imageView({
      shot: pair.dry,
      label: dryLabel(dryHeight),
      height: dryHeight,
      cityName,
      placeLine: pair.placeLine,
    }),
    flood: imageView({
      shot: pair.flood,
      label: floodLabel(floodHeight),
      height: floodHeight,
      cityName,
      placeLine: pair.placeLine,
    }),
    pins: visiblePins(pair),
    riverLabel: { name: SATELLITE_RIVER_LABEL, ...imagePercent(pair.bbox, pair.riverLabelAt) },
    sourceLine: `${SATELLITE_SOURCE_LEAD} ${reading.seriesId}`,
  };
}

function leadText(cityName: string, pair: SatellitePair): string {
  const low = `${SATELLITE_LEAD_LOW_TEXT} (${yearOf(pair.dry.date)})`;
  const high = `${SATELLITE_LEAD_HIGH_TEXT} (${yearOf(pair.flood.date)})`;
  return `${cityName} ${low} ${high}. ${SATELLITE_LEAD_TAIL}`;
}

function dryLabel(height: string): string {
  const lead = `${SATELLITE_DRY_MARK}${NO_BREAK_SPACE}${SATELLITE_DRY_LEAD}`;
  return `${lead}${SATELLITE_LABEL_SEPARATOR}${height}`;
}

function floodLabel(height: string): string {
  const lead = `${SATELLITE_FLOOD_LEAD}${SATELLITE_LABEL_SEPARATOR}${height}`;
  return `${lead}${NO_BREAK_SPACE}${SATELLITE_FLOOD_MARK}`;
}

function visiblePins(pair: SatellitePair): SatelliteMarker[] {
  return pair.pins.map((spot) => markerFor(pair, spot)).filter((marker) => isInsideImage(marker));
}

function markerFor(pair: SatellitePair, spot: MapSpot): SatelliteMarker {
  return { name: spot.name, ...imagePercent(pair.bbox, spot.at) };
}

function imageView(input: ImageInput): SatelliteImageView {
  const { shot, label, height, cityName, placeLine } = input;
  return {
    date: shot.date,
    year: yearOf(shot.date),
    imagePath: shot.imagePath,
    worldviewUrl: shot.worldviewUrl,
    label,
    alt: `${SATELLITE_IMAGE_ALT_LEAD} ${placeLine}, ${shot.date}. Altura en ${cityName}: ${height}.`,
  };
}

function yearOf(date: string): string {
  return date.slice(-YEAR_LENGTH);
}
