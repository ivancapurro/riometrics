import { NoaaPayloadError } from "./errors";

export type EnsoPhase =
  | "el-nino-advisory"
  | "la-nina-advisory"
  | "el-nino-watch"
  | "la-nina-watch"
  | "ended"
  | "neutral";

const PHASE_BY_STATUS: ReadonlyMap<string, EnsoPhase> = new Map<string, EnsoPhase>([
  ["el nino advisory", "el-nino-advisory"],
  ["la nina advisory", "la-nina-advisory"],
  ["el nino watch", "el-nino-watch"],
  ["la nina watch", "la-nina-watch"],
  ["final el nino advisory", "ended"],
  ["final la nina advisory", "ended"],
  ["not active", "neutral"],
]);

export function phaseOf(statusName: string): EnsoPhase {
  const phase = PHASE_BY_STATUS.get(foldName(statusName));
  if (phase === undefined) {
    throw new NoaaPayloadError(`Estado del aviso de El Niño desconocido: ${statusName}`);
  }
  return phase;
}

function foldName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
