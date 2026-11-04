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

export type GeoPoint = {
  lon: number;
  lat: number;
};

export type MapSpot = {
  name: string;
  at: GeoPoint;
};

export type SatellitePair = {
  placeLine: string;
  bbox: SatelliteBbox;
  dry: SatelliteShot;
  flood: SatelliteShot;
  readings: readonly SatelliteCityReading[];
  /** Town centers, drawn as yellow points on the image. */
  pins: readonly MapSpot[];
  /** A point on the river channel, where the "río Paraná" label sits. */
  riverLabelAt: GeoPoint;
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
    pins: [
      { name: "Paso de la Patria", at: { lon: -58.5725, lat: -27.3172 } },
      { name: "Corrientes", at: { lon: -58.834, lat: -27.4806 } },
    ],
    riverLabelAt: { lon: -58.639, lat: -27.207 },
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
    pins: [
      { name: "Santa Fe", at: { lon: -60.7, lat: -31.6333 } },
      { name: "Paraná", at: { lon: -60.518, lat: -31.733 } },
    ],
    riverLabelAt: { lon: -60.326, lat: -31.575 },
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
    pins: [{ name: "Rosario", at: { lon: -60.639, lat: -32.9468 } }],
    riverLabelAt: { lon: -60.687, lat: -32.769 },
  },
];
