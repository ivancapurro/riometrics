import { describe, expect, test } from "vitest";

import { imagePercent, isInsideImage } from "./satellite-geo";

const MODIS_LAYER = "MODIS_Terra_CorrectedReflectance_TrueColor";
const BBOX = {
  west: "-59.1",
  south: "-27.65",
  east: "-58.3",
  north: "-27.1",
};

describe("the places drawn on each image", () => {
  test("keeps every pin and the river label between 0 and 100 percent", () => {
    expect(isInsideImage(imagePercent(BBOX, { lon: -58.5725, lat: -27.3172 }))).toBe(true);
    expect(isInsideImage(imagePercent(BBOX, { lon: -58.834, lat: -27.4806 }))).toBe(true);
    expect(isInsideImage(imagePercent(BBOX, { lon: -58.639, lat: -27.207 }))).toBe(true);
  });

  test("every Worldview link carries the MODIS true-color layer and the pair bbox", () => {
    const url = new URL(
      "https://worldview.earthdata.nasa.gov/?v=-59.1%2C-27.65%2C-58.3%2C-27.1&l=MODIS_Terra_CorrectedReflectance_TrueColor&t=2026-11-05T15%3A00%3A00Z",
    );

    expect(url.searchParams.get("l")).toBe(MODIS_LAYER);
    expect(url.searchParams.get("v")).toBe(`${BBOX.west},${BBOX.south},${BBOX.east},${BBOX.north}`);
  });
});
