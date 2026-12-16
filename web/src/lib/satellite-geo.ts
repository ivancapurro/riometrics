import type { GeoPoint, SatelliteBbox } from "./satellite-data";

const PERCENT = 100;

export type ImagePercent = {
  x: number;
  y: number;
};

/** Where a place sits on the satellite crop, in percent from its top-left corner. */
export function imagePercent(bbox: SatelliteBbox, at: GeoPoint): ImagePercent {
  const west = Number(bbox.west);
  const east = Number(bbox.east);
  const south = Number(bbox.south);
  const north = Number(bbox.north);
  return {
    x: ((at.lon - west) / (east - west)) * PERCENT,
    y: ((north - at.lat) / (north - south)) * PERCENT,
  };
}

export function isInsideImage(point: ImagePercent): boolean {
  return point.x >= 0 && point.x <= PERCENT && point.y >= 0 && point.y <= PERCENT;
}
