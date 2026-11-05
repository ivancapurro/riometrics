declare module "../../scripts/satellite-assets.mjs" {
  export const SATELLITE_WHITE_PIXEL_THRESHOLD: number;

  export type SatelliteObservation = {
    date: string;
    heightCm: number;
  };

  export type NormalCandidate = {
    date: string;
    heightCm: number;
  };

  export type NormalCandidates = {
    sameMonth: NormalCandidate[];
    previousMonth: NormalCandidate[];
    nextMonth: NormalCandidate[];
  };

  export function monthMedian(values: number[]): number;
  export function medianByMonth(observations: SatelliteObservation[]): Map<number, number>;
  export function buildNormalCandidates(input: {
    heightsByDate: Map<string, number>;
    medianCm: number;
    month: number;
  }): NormalCandidates;
  export function chooseNormalCandidate(candidates: NormalCandidates): NormalCandidate | null;
  export function cloudFractionFromPixels(pixels: Uint8Array): number;
  export function cloudFractionFromImageFile(imagePath: string): Promise<number>;
  export function satelliteSummaryText(date: string, heightText: string, cloudy?: boolean): string;
}
