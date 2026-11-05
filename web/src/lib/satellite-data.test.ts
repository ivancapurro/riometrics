import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { SATELLITE_IMAGE_MAX_BYTES } from "./constants";
import { SATELLITE_CITIES, SATELLITE_REFERENCE_MONTH } from "./satellite-data";
import { imagePercent, isInsideImage } from "./satellite-geo";

const MODIS_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";

function allImages() {
  return SATELLITE_CITIES.flatMap((city) => [city.latest, ...city.normals]);
}

function publicFile(imagePath: string): string {
  return fileURLToPath(new URL(`../../public${imagePath}`, import.meta.url));
}

describe("the generated satellite manifest", () => {
  test("keeps the November reference month fixed", () => {
    expect(SATELLITE_REFERENCE_MONTH).toBe(11);
  });

  test("has six cities, each with twelve normal references and one latest image", () => {
    expect(SATELLITE_CITIES.map((city) => city.slug)).toEqual([
      "paso-de-la-patria",
      "corrientes",
      "barranqueras",
      "santa-fe",
      "parana",
      "rosario",
    ]);
    for (const city of SATELLITE_CITIES) {
      expect(city.normals).toHaveLength(12);
      expect(city.latest.cloudy).toBeTypeOf("boolean");
      expect(city.latest.imagePath).toBe(`/satelite/latest/${city.slug}.png`);
      expect(city.normals.map((normal) => normal.imagePath)).toEqual(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
          (month) => `/satelite/normal/${city.slug}/${String(month).padStart(2, "0")}.jpg`,
        ),
      );
    }
  });

  test("every Worldview link carries the MODIS true-color layer and the pair bbox", () => {
    for (const city of SATELLITE_CITIES) {
      const bbox = city.bbox;
      for (const shot of [city.latest, ...city.normals]) {
        const url = new URL(shot.worldviewUrl);
        expect(url.searchParams.get("l")).toBe(MODIS_LAYER);
        expect(url.searchParams.get("v")).toBe(
          `${bbox.west},${bbox.south},${bbox.east},${bbox.north}`,
        );
      }
    }
  });
});

describe("the images in public", () => {
  test("every satelite asset exists and stays below the size cap", () => {
    expect(allImages().map((shot) => shot.imagePath)).toHaveLength(78);
    for (const shot of allImages()) {
      expect(statSync(publicFile(shot.imagePath)).isFile()).toBe(true);
      expect(statSync(publicFile(shot.imagePath)).size).toBeLessThanOrEqual(
        SATELLITE_IMAGE_MAX_BYTES,
      );
    }
  });
});

describe("the places drawn on each image", () => {
  test.each(SATELLITE_CITIES.map((city) => [city.slug, city] as const))(
    "%s keeps every pin and the river label between 0 and 100 percent",
    (_slug, city) => {
      for (const spot of city.pins) {
        expect(isInsideImage(imagePercent(city.bbox, spot.at)), spot.name).toBe(true);
      }
      expect(isInsideImage(imagePercent(city.bbox, city.riverLabelAt))).toBe(true);
    },
  );
});
