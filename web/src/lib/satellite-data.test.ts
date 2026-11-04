import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { SATELLITE_IMAGE_MAX_BYTES } from "./constants";
import { SATELLITE_PAIRS, type SatellitePair, type SatelliteShot } from "./satellite-data";
import { imagePercent, isInsideImage } from "./satellite-geo";

const MODIS_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";

const EXPECTED_WORLDVIEW_LINKS = [
  "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2022-01-22-T15:00:00Z",
  "https://worldview.earthdata.nasa.gov/?v=-59.1,-27.65,-58.3,-27.1&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2016-01-22-T15:00:00Z",
  "https://worldview.earthdata.nasa.gov/?v=-61.0,-31.95,-60.2,-31.4&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2022-01-13-T15:00:00Z",
  "https://worldview.earthdata.nasa.gov/?v=-61.0,-31.95,-60.2,-31.4&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2016-01-22-T15:00:00Z",
  "https://worldview.earthdata.nasa.gov/?v=-60.9,-33.15,-60.1,-32.6&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2022-01-11-T15:00:00Z",
  "https://worldview.earthdata.nasa.gov/?v=-60.9,-33.15,-60.1,-32.6&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2016-01-27-T15:00:00Z",
];

const EXPECTED_IMAGE_FILES = [
  "wv_paso_2022-01-22.jpg",
  "wv_paso_2016-01-22.jpg",
  "wv_santafe_2022-01-13.jpg",
  "wv_santafe_2016-01-22.jpg",
  "wv_rosario_2022-01-11.jpg",
  "wv_rosario_2016-01-27.jpg",
];

function allShots(): SatelliteShot[] {
  return SATELLITE_PAIRS.flatMap((pair) => [pair.dry, pair.flood]);
}

function publicFile(imagePath: string): string {
  return fileURLToPath(new URL(`../../public${imagePath}`, import.meta.url));
}

describe("the Worldview links", () => {
  test("are the exact permanent links from the PO table, dry first then flood, per pair", () => {
    expect(allShots().map((shot) => shot.worldviewUrl)).toEqual(EXPECTED_WORLDVIEW_LINKS);
  });

  test("every link shows the MODIS true-color layer and no other layer", () => {
    for (const shot of allShots()) {
      expect(shot.worldviewUrl).toContain(`&l=${MODIS_LAYER}&`);
      expect(shot.worldviewUrl).not.toMatch(/Landsat|HLS|Sentinel|Coastline|Labels|Reference/i);
    }
  });

  test("every link carries the bbox of its pair, in Worldview's west,south,east,north order", () => {
    for (const pair of SATELLITE_PAIRS) {
      const { west, south, east, north } = pair.bbox;
      for (const shot of [pair.dry, pair.flood]) {
        expect(shot.worldviewUrl).toContain(`?v=${west},${south},${east},${north}&`);
      }
    }
  });
});

describe("the images in public", () => {
  test("the six Worldview JPEGs the section uses are in public/satelite", () => {
    expect(allShots().map((shot) => shot.imagePath)).toEqual(
      EXPECTED_IMAGE_FILES.map((file) => `/satelite/${file}`),
    );
    for (const shot of allShots()) {
      expect(statSync(publicFile(shot.imagePath)).isFile()).toBe(true);
    }
  });

  test.each(allShots().map((shot) => [shot.imagePath] as const))(
    "%s weighs at most the 80 KB cap",
    (imagePath) => {
      expect(statSync(publicFile(imagePath)).size).toBeLessThanOrEqual(SATELLITE_IMAGE_MAX_BYTES);
    },
  );
});

describe("the places drawn on each image", () => {
  test.each(SATELLITE_PAIRS.map((pair) => [pair.placeLine, pair] as const))(
    "%s keeps every pin and the river label between 0 and 100 percent",
    (_placeLine, pair: SatellitePair) => {
      for (const spot of pair.pins) {
        expect(isInsideImage(imagePercent(pair.bbox, spot.at)), spot.name).toBe(true);
      }
      expect(isInsideImage(imagePercent(pair.bbox, pair.riverLabelAt))).toBe(true);
    },
  );
});
