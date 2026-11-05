import type {
  SatelliteCityData,
  SatelliteLatestReference,
  SatelliteManifest,
  SatelliteNormalReference,
} from "../lib/satellite-data";

const BASE_BBOX = {
  west: "-59.1",
  south: "-27.65",
  east: "-58.3",
  north: "-27.1",
} as const;

const COMMON_LATEST = {
  date: "05/11/2026",
  dateIso: "2026-11-05",
  heightCm: 720,
  cloudy: false,
  imagePath: "/satelite/latest/paso-de-la-patria.png",
  worldviewUrl: "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1",
} as const satisfies SatelliteLatestReference;

const COMMON_NORMAL = {
  month: 11,
  medianCm: 374,
  date: "19/11/2025",
  dateIso: "2025-11-19",
  heightCm: 378,
  imagePath: "/satelite/normal/paso-de-la-patria/11.png",
  worldviewUrl: "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1",
} as const satisfies SatelliteNormalReference;

function isoDateFromDisplay(date: string): string {
  const [day, month, year] = date.split("/");
  return `${year}-${month}-${day}`;
}

function pairCity(input: {
  slug: string;
  name: string;
  seriesId: number;
  placeLine?: string;
  latestHeightCm?: number;
  normalHeightCm?: number;
  latestDate?: string;
  normalDate?: string;
  latestPath?: string;
  normalPath?: string;
  pins: SatelliteCityData["pins"];
  riverLabelAt: SatelliteCityData["riverLabelAt"];
}): SatelliteCityData {
  return {
    slug: input.slug,
    name: input.name,
    placeLine: input.placeLine ?? "río Paraná",
    seriesId: input.seriesId,
    bbox: BASE_BBOX,
    pins: input.pins,
    riverLabelAt: input.riverLabelAt,
    latest: {
      ...COMMON_LATEST,
      date: input.latestDate ?? COMMON_LATEST.date,
      dateIso: input.latestDate ? isoDateFromDisplay(input.latestDate) : COMMON_LATEST.dateIso,
      heightCm: input.latestHeightCm ?? COMMON_LATEST.heightCm,
      imagePath: input.latestPath ?? COMMON_LATEST.imagePath,
    },
    normals: [
      {
        ...COMMON_NORMAL,
        date: input.normalDate ?? COMMON_NORMAL.date,
        dateIso: input.normalDate ? isoDateFromDisplay(input.normalDate) : COMMON_NORMAL.dateIso,
        heightCm: input.normalHeightCm ?? COMMON_NORMAL.heightCm,
        imagePath: input.normalPath ?? COMMON_NORMAL.imagePath,
      },
    ],
  };
}

export const satelliteDataFixture = {
  referenceMonth: 11,
  cities: [
    pairCity({
      slug: "paso-de-la-patria",
      name: "Paso de la Patria",
      seriesId: 18,
      placeLine: "Paso de la Patria y Corrientes",
      latestHeightCm: 720,
      normalHeightCm: 378,
      latestDate: "05/11/2026",
      normalDate: "19/11/2025",
      latestPath: "/satelite/latest/paso-de-la-patria.png",
      normalPath: "/satelite/normal/paso-de-la-patria/11.png",
      pins: [
        { name: "Paso de la Patria", at: { lon: -58.5725, lat: -27.3172 } },
        { name: "Corrientes", at: { lon: -58.834, lat: -27.4806 } },
      ],
      riverLabelAt: { lon: -58.639, lat: -27.207 },
    }),
    pairCity({
      slug: "corrientes",
      name: "Corrientes",
      seriesId: 19,
      placeLine: "Paso de la Patria y Corrientes",
      latestHeightCm: 710,
      normalHeightCm: 372,
      latestPath: "/satelite/latest/corrientes.png",
      normalPath: "/satelite/normal/corrientes/11.png",
      pins: [
        { name: "Paso de la Patria", at: { lon: -58.5725, lat: -27.3172 } },
        { name: "Corrientes", at: { lon: -58.834, lat: -27.4806 } },
      ],
      riverLabelAt: { lon: -58.639, lat: -27.207 },
    }),
    pairCity({
      slug: "barranqueras",
      name: "Barranqueras",
      seriesId: 20,
      latestHeightCm: 690,
      normalHeightCm: 360,
      latestPath: "/satelite/latest/barranqueras.png",
      normalPath: "/satelite/normal/barranqueras/11.png",
      pins: [
        { name: "Barranqueras", at: { lon: -58.9, lat: -27.48 } },
        { name: "Resistencia", at: { lon: -58.95, lat: -27.44 } },
      ],
      riverLabelAt: { lon: -58.88, lat: -27.3 },
    }),
    pairCity({
      slug: "santa-fe",
      name: "Santa Fe",
      seriesId: 30,
      latestHeightCm: 640,
      normalHeightCm: 321,
      latestPath: "/satelite/latest/santa-fe.png",
      normalPath: "/satelite/normal/santa-fe/11.png",
      pins: [
        { name: "Santa Fe", at: { lon: -60.7, lat: -31.6 } },
        { name: "Santo Tomé", at: { lon: -60.8, lat: -31.67 } },
      ],
      riverLabelAt: { lon: -60.72, lat: -31.53 },
    }),
    pairCity({
      slug: "parana",
      name: "Paraná",
      seriesId: 31,
      latestHeightCm: 650,
      normalHeightCm: 330,
      latestPath: "/satelite/latest/parana.png",
      normalPath: "/satelite/normal/parana/11.png",
      pins: [
        { name: "Paraná", at: { lon: -60.53, lat: -31.73 } },
        { name: "Santa Fe", at: { lon: -60.7, lat: -31.6 } },
      ],
      riverLabelAt: { lon: -60.62, lat: -31.62 },
    }),
    pairCity({
      slug: "rosario",
      name: "Rosario",
      seriesId: 34,
      latestHeightCm: 615,
      normalHeightCm: 305,
      latestPath: "/satelite/latest/rosario.png",
      normalPath: "/satelite/normal/rosario/11.png",
      pins: [
        { name: "Rosario", at: { lon: -60.63, lat: -32.95 } },
        { name: "Victoria", at: { lon: -60.82, lat: -32.62 } },
      ],
      riverLabelAt: { lon: -60.7, lat: -32.77 },
    }),
  ],
} satisfies SatelliteManifest;
