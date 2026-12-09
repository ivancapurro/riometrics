import {
  CORRECTION_VOID_PHRASE,
  ENTRY_ALERT_PHRASE,
  ENTRY_EVACUATION_PHRASE,
  EXIT_EVACUATION_TO_NORMAL_PHRASE,
  EXIT_TO_ALERT_PHRASE,
  EXIT_TO_NORMAL_PHRASE,
  MESSAGE_FOOTER,
  PLACE_PREFIX,
  STATE_LABEL_ALERT,
  STATE_LABEL_EVACUATION,
  STATE_LABEL_NORMAL,
  STILL_IN_ALERT_LABEL,
  STILL_IN_EVACUATION_LABEL,
} from "./constants.js";
import { formatDayMonth, formatMeters } from "./format.js";
import { levelOf } from "./levels.js";
import { type TrendObservation, trendClause, trendWord } from "./trend.js";
import type { CrossingKind, DailyReading, RiverLevelName } from "./types.js";

type MessageParts = {
  centimeters: number;
  level: RiverLevelName;
  body: readonly string[];
  lateDate: string | null;
};

export function assembleMessage(parts: MessageParts): string {
  const lines = [firstLine(parts.centimeters, parts.level), ...parts.body];
  if (parts.lateDate !== null) {
    lines.push(`Atrasado: la lectura es del ${formatDayMonth(parts.lateDate)}.`);
  }
  lines.push(MESSAGE_FOOTER);
  return lines.join("\n");
}

export function stateSentence(reading: DailyReading): string {
  const height = formatMeters(reading.centimeters);
  const when = formatDayMonth(reading.calendarDate);
  const label = stateLabel(levelOf(reading.centimeters));
  return `Estado actual: ${height} m el ${when}, ${label}.`;
}

export function crossingSentence(
  kind: CrossingKind,
  reading: DailyReading,
  observed: TrendObservation | null,
): string {
  const head = `${placeAndHeight(reading)}. ${crossingPhrase(kind)}`;
  return withTrend(head, observed);
}

export function trendSentence(reading: DailyReading, observed: TrendObservation): string {
  const word = trendWord(observed.direction);
  const detail = trendClause(observed);
  return `${placeAndHeight(reading)}. Cambió la tendencia: ahora ${word} (${detail}).`;
}

export function correctionSentence(
  correction: DailyReading,
  latest: DailyReading,
  withCrossing: boolean,
): string {
  const when = formatDayMonth(correction.calendarDate);
  const height = formatMeters(correction.centimeters);
  const head = `Corrección: el INA corrigió la lectura del ${when} a ${height} m.`;
  const followUp = correctionFollowUp(latest, withCrossing);
  return followUp === "" ? head : `${head} ${followUp}`;
}

export function lateReadingDate(calendarDate: string, today: string): string | null {
  if (calendarDate < today) {
    return calendarDate;
  }
  return null;
}

export type DiscrepancyMessageInput = {
  calendarDate: string;
  inaCentimeters: number;
  prefecturaCentimeters: number;
};

export function discrepancyMessage(input: DiscrepancyMessageInput): string {
  const when = formatDayMonth(input.calendarDate);
  const ina = formatMeters(input.inaCentimeters);
  const prefectura = formatMeters(input.prefecturaCentimeters);
  const diffCm = Math.abs(input.inaCentimeters - input.prefecturaCentimeters);
  return `riometrics, control interno: el ${when} el INA dice ${ina} m y Prefectura ${prefectura} m (diferencia ${diffCm} cm). Revisá antes de confiar en el aviso público.`;
}

function firstLine(centimeters: number, level: RiverLevelName): string {
  return `${formatMeters(centimeters)} m, ${stateLabel(level)}`;
}

function stateLabel(level: RiverLevelName): string {
  switch (level) {
    case "evacuation":
      return STATE_LABEL_EVACUATION;
    case "alert":
      return STATE_LABEL_ALERT;
    case "normal":
      return STATE_LABEL_NORMAL;
    default: {
      const unexpected: never = level;
      throw new Error(`Unexpected river level: ${String(unexpected)}`);
    }
  }
}

function placeAndHeight(reading: DailyReading): string {
  const height = formatMeters(reading.centimeters);
  const when = formatDayMonth(reading.calendarDate);
  return `${PLACE_PREFIX}: ${height} m el ${when}`;
}

function crossingPhrase(kind: CrossingKind): string {
  switch (kind) {
    case "entry-alert":
      return `${ENTRY_ALERT_PHRASE}.`;
    case "entry-evacuation":
      return `${ENTRY_EVACUATION_PHRASE}.`;
    case "exit-to-alert":
      return EXIT_TO_ALERT_PHRASE;
    case "exit-to-normal":
      return EXIT_TO_NORMAL_PHRASE;
    case "exit-evacuation-to-normal":
      return EXIT_EVACUATION_TO_NORMAL_PHRASE;
    default: {
      const unexpected: never = kind;
      throw new Error(`Unexpected crossing: ${String(unexpected)}`);
    }
  }
}

function withTrend(sentence: string, observed: TrendObservation | null): string {
  if (observed === null) {
    return sentence;
  }
  return `${sentence} ${trendClause(observed)}.`;
}

function correctionFollowUp(latest: DailyReading, withCrossing: boolean): string {
  const level = levelOf(latest.centimeters);
  switch (level) {
    case "alert":
      return withCrossing
        ? ""
        : `Sigue en ${STILL_IN_ALERT_LABEL} (${formatMeters(latest.centimeters)} m).`;
    case "evacuation":
      return withCrossing
        ? ""
        : `Sigue en ${STILL_IN_EVACUATION_LABEL} (${formatMeters(latest.centimeters)} m).`;
    case "normal":
      return CORRECTION_VOID_PHRASE;
    default: {
      const unexpected: never = level;
      throw new Error(`Unexpected river level: ${String(unexpected)}`);
    }
  }
}
