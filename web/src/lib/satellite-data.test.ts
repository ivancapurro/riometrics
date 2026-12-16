import { describe, expect, test } from "vitest";

import { imagePercent, isInsideImage } from "./satellite-geo";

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
});
