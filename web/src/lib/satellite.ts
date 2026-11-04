import {
  SATELLITE_COMPARE_JOIN,
  SATELLITE_COMPARE_LEAD,
  SATELLITE_DRY_LEAD,
  SATELLITE_FLOOD_LEAD,
  SATELLITE_IMAGE_ALT_LEAD,
  SATELLITE_LABEL_SEPARATOR,
  SATELLITE_SOURCE_LEAD,
} from "./constants";
import { formatHeightMeters } from "./height-centimeters";
import {
  SATELLITE_PAIRS,
  type SatelliteCityReading,
  type SatellitePair,
  type SatelliteShot,
} from "./satellite-data";
import type { City } from "./types";

export type SatelliteImageView = {
  date: string;
  imagePath: string;
  worldviewUrl: string;
  label: string;
  alt: string;
};

export type SatelliteView = {
  compareLabel: string;
  dry: SatelliteImageView;
  flood: SatelliteImageView;
  showsNegativeNote: boolean;
  sourceLine: string;
};

type PairReading = {
  pair: SatellitePair;
  reading: SatelliteCityReading;
};

type ImageInput = {
  shot: SatelliteShot;
  lead: string;
  centimeters: number;
  cityName: string;
  placeLine: string;
};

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
  return {
    compareLabel: `${SATELLITE_COMPARE_LEAD} ${pair.dry.date} ${SATELLITE_COMPARE_JOIN} ${pair.flood.date}`,
    dry: imageView({
      shot: pair.dry,
      lead: SATELLITE_DRY_LEAD,
      centimeters: reading.dryCm,
      cityName,
      placeLine: pair.placeLine,
    }),
    flood: imageView({
      shot: pair.flood,
      lead: SATELLITE_FLOOD_LEAD,
      centimeters: reading.floodCm,
      cityName,
      placeLine: pair.placeLine,
    }),
    showsNegativeNote: reading.dryCm < 0 || reading.floodCm < 0,
    sourceLine: `${SATELLITE_SOURCE_LEAD} ${reading.seriesId}.`,
  };
}

function imageView(input: ImageInput): SatelliteImageView {
  const height = formatHeightMeters(input.centimeters);
  const { shot, lead, cityName, placeLine } = input;
  return {
    date: shot.date,
    imagePath: shot.imagePath,
    worldviewUrl: shot.worldviewUrl,
    label: [lead, shot.date, `${cityName} ${height}`].join(SATELLITE_LABEL_SEPARATOR),
    alt: `${SATELLITE_IMAGE_ALT_LEAD} ${placeLine}, ${shot.date}. Altura en ${cityName}: ${height}.`,
  };
}
