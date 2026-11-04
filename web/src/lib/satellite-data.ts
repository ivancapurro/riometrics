/** Coordinates as written in the Worldview links, so "-61.0" stays "-61.0". */
export type SatelliteBbox = {
  west: string;
  south: string;
  east: string;
  north: string;
};

export type SatelliteShot = {
  date: string;
  imagePath: string;
  worldviewUrl: string;
};

export type SatelliteCityReading = {
  citySlug: string;
  seriesId: number;
  dryCm: number;
  floodCm: number;
};

export type SatellitePair = {
  placeLine: string;
  bbox: SatelliteBbox;
  dry: SatelliteShot;
  flood: SatelliteShot;
  readings: readonly SatelliteCityReading[];
};

/** Fixed pairs from the PO document. Heights are the first INA reading of each day, in centimeters. */
export const SATELLITE_PAIRS: readonly SatellitePair[] = [
  {
    placeLine: "Paso de la Patria y Corrientes",
    bbox: { west: "-59.1", south: "-27.65", east: "-58.3", north: "-27.1" },
    dry: {
      date: "22/01/2022",
      imagePath: "/satelite/wv_paso_2022-01-22.jpg",
      worldviewUrl:
        "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2022-01-22-T15:00:00Z",
    },
    flood: {
      date: "22/01/2016",
      imagePath: "/satelite/wv_paso_2016-01-22.jpg",
      worldviewUrl:
        "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2016-01-22-T15:00:00Z",
    },
    readings: [
      { citySlug: "paso-de-la-patria", seriesId: 18, dryCm: 42, floodCm: 764 },
      { citySlug: "corrientes", seriesId: 19, dryCm: 7, floodCm: 737 },
      { citySlug: "barranqueras", seriesId: 20, dryCm: 10, floodCm: 721 },
    ],
  },
  {
    placeLine: "Santa Fe y Paraná",
    bbox: { west: "-61.0", south: "-31.95", east: "-60.2", north: "-31.4" },
    dry: {
      date: "13/01/2022",
      imagePath: "/satelite/wv_santafe_2022-01-13.jpg",
      worldviewUrl:
        "https://worldview.earthdata.nasa.gov/?v=-61.0,-31.95,-60.2,-31.4&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2022-01-13-T15:00:00Z",
    },
    flood: {
      date: "22/01/2016",
      imagePath: "/satelite/wv_santafe_2016-01-22.jpg",
      worldviewUrl:
        "https://worldview.earthdata.nasa.gov/?v=-61.0,-31.95,-60.2,-31.4&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2016-01-22-T15:00:00Z",
    },
    readings: [
      { citySlug: "santa-fe", seriesId: 30, dryCm: -22, floodCm: 631 },
      { citySlug: "parana", seriesId: 29, dryCm: -42, floodCm: 597 },
    ],
  },
  {
    placeLine: "Rosario",
    bbox: { west: "-60.9", south: "-33.15", east: "-60.1", north: "-32.6" },
    dry: {
      date: "11/01/2022",
      imagePath: "/satelite/wv_rosario_2022-01-11.jpg",
      worldviewUrl:
        "https://worldview.earthdata.nasa.gov/?v=-60.9,-33.15,-60.1,-32.6&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2022-01-11-T15:00:00Z",
    },
    flood: {
      date: "27/01/2016",
      imagePath: "/satelite/wv_rosario_2016-01-27.jpg",
      worldviewUrl:
        "https://worldview.earthdata.nasa.gov/?v=-60.9,-33.15,-60.1,-32.6&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2016-01-27-T15:00:00Z",
    },
    readings: [{ citySlug: "rosario", seriesId: 34, dryCm: -30, floodCm: 542 }],
  },
];
