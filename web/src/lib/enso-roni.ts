import { NoaaPayloadError } from "./errors";

const RONI_ROW = /^[A-Z]{3}\s+\d{4}\s+(-?\d+\.\d+)$/;

/** The most recent RONI value in NOAA's RONI.ascii.txt, where the rows run oldest to newest. */
export function parseLatestRoni(text: string): number {
  const values = text
    .split("\n")
    .map((line) => RONI_ROW.exec(line.trim())?.[1])
    .filter((value): value is string => value !== undefined);
  const latest = values.at(-1);
  if (latest === undefined) {
    throw new NoaaPayloadError("NOAA no tiene valores de RONI");
  }
  return Number(latest);
}
