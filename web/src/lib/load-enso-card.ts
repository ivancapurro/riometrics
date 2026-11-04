import { NOAA_ENSO_DISCUSSION_URL, NOAA_RONI_URL } from "./constants";
import { buildEnsoCard, type EnsoCardView, type EnsoReading } from "./enso-copy";
import { parseEnsoDiscussion } from "./enso-discussion";
import { phaseOf } from "./enso-phase";
import { parseLatestRoni } from "./enso-roni";
import { type NoaaFetchDeps, readNoaaText } from "./noaa-fetch";

export type EnsoLoadDeps = NoaaFetchDeps;

/**
 * Reads NOAA at build time. Never throws: without the status there is no card,
 * and without the RONI the card drops only the strength word.
 */
export async function loadEnsoCard(deps: EnsoLoadDeps): Promise<EnsoCardView | null> {
  const reading = await settle(() => readEnsoReading(deps));
  if (reading === null) {
    return null;
  }
  const roni = await settle(() => readLatestRoni(deps));
  return buildEnsoCard({ reading, roni });
}

async function readEnsoReading(deps: EnsoLoadDeps): Promise<EnsoReading> {
  const discussion = parseEnsoDiscussion(await readNoaaText(NOAA_ENSO_DISCUSSION_URL, deps));
  return { phase: phaseOf(discussion.statusName), discussion };
}

async function readLatestRoni(deps: EnsoLoadDeps): Promise<number> {
  return parseLatestRoni(await readNoaaText(NOAA_RONI_URL, deps));
}

async function settle<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    console.warn("La tarjeta de El Niño no se muestra o se muestra incompleta:", error);
    return null;
  }
}
