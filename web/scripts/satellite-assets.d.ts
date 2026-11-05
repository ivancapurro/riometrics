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

export declare function monthMedian(values: number[]): number;
export declare function medianByMonth(observations: SatelliteObservation[]): Map<number, number>;
export declare function buildNormalCandidates(input: {
  heightsByDate: Map<string, number>;
  medianCm: number;
  month: number;
}): NormalCandidates;
export declare function chooseNormalCandidate(candidates: NormalCandidates): NormalCandidate | null;
export declare function cloudFractionFromPixels(pixels: Uint8Array): number;
export declare function cloudFractionFromImageFile(imagePath: string): Promise<number>;
export declare function satelliteSummaryText(
  date: string,
  heightText: string,
  cloudy?: boolean,
): string;
