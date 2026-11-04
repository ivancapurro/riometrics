import { describe, expect, test } from "vitest";
import type { SatelliteBbox } from "./satellite-data";
import { imagePercent, isInsideImage } from "./satellite-geo";

const PASO_BBOX: SatelliteBbox = { west: "-59.1", south: "-27.65", east: "-58.3", north: "-27.1" };

describe("the place of a point on the image", () => {
  test("the north-west corner is 0 and 0, the south-east corner is 100 and 100", () => {
    expect(imagePercent(PASO_BBOX, { lon: -59.1, lat: -27.1 })).toEqual({ x: 0, y: 0 });
    expect(imagePercent(PASO_BBOX, { lon: -58.3, lat: -27.65 })).toEqual({ x: 100, y: 100 });
  });

  test("the middle of the box is the middle of the image", () => {
    const middle = imagePercent(PASO_BBOX, { lon: -58.7, lat: -27.375 });

    expect(middle.x).toBeCloseTo(50, 6);
    expect(middle.y).toBeCloseTo(50, 6);
  });

  test("Paso de la Patria lands at its real longitude and latitude inside the Paso box", () => {
    const paso = imagePercent(PASO_BBOX, { lon: -58.5725, lat: -27.3172 });

    expect(paso.x).toBeCloseTo(65.9, 1);
    expect(paso.y).toBeCloseTo(39.5, 1);
  });

  test("a point east of the box is outside the image", () => {
    expect(isInsideImage(imagePercent(PASO_BBOX, { lon: -58.0, lat: -27.4 }))).toBe(false);
  });
});
