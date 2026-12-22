import { formatDayMonth } from "../calendar-date";
import {
  CENTIMETERS_PER_METER,
  HISTORY_EMPTY_PERIOD_TEXT,
  HISTORY_ERROR_TEXT,
  INA_SOURCE_LABEL,
  PREFECTURA_TREND_FALL_TEXT,
  PREFECTURA_TREND_RISE_TEXT,
  SOURCE_LINE_ART_MARKER,
  SOURCE_LINE_SEPARATOR,
  TREND_FALL_TEXT,
  TREND_RISE_TEXT,
} from "../constants";
import { formatHeightMeters } from "../height-centimeters";
import { formatReferenceLevelsLine } from "../reference-levels";
import type { CurrentHeightAnswer, HistoryAnswer, MeasurementAnswer } from "../river-query-answers";
import { riverStatus } from "../river-status";
import type { CityLevels, RiverStatusLevel } from "../types";
import { buildCardChart, type CardChart } from "./river-card-chart";

export type CardDirection = "sube" | "baja" | "igual";

export type CardMovement = {
  sentido: CardDirection;
  texto: string;
};

/** What the card shows, already written: its script only places these texts and this drawing. */
export type RiverCard = {
  ciudad: string;
  lugar: string;
  altura: string;
  estado: { nivel: RiverStatusLevel; texto: string } | null;
  aviso_dato_viejo: string | null;
  movimientos: readonly CardMovement[];
  lectura: string;
  /** Null when the chart already marks them. */
  niveles: string | null;
  grafico: CardChart | null;
  sin_grafico: string | null;
  aviso: string;
};

export type RiverCardInput = {
  height: CurrentHeightAnswer;
  /** Null when the history failed or came too late: the card then has no chart. */
  history: HistoryAnswer | null;
};

type ChartOutcome = { chart: CardChart; missing: null } | { chart: null; missing: string };

export const CHART_MISMATCH_TEXT =
  "Sin gráfico: el historial todavía no coincide con esta lectura.";
const PREFECTURA_SHORT_NAME = "Prefectura";
const RISE_WORDS: readonly string[] = [TREND_RISE_TEXT, PREFECTURA_TREND_RISE_TEXT];
const FALL_WORDS: readonly string[] = [TREND_FALL_TEXT, PREFECTURA_TREND_FALL_TEXT];

/** Reads the two answers the model gets, so the card cannot state another height than the text. */
export function buildRiverCard({ height, history }: RiverCardInput): RiverCard {
  const levels = levelsOf(height);
  const centimeters = toCentimeters(height.altura_m);
  const status = riverStatus(centimeters, levels);
  const { chart, missing } = chartOutcome({ height, history });
  return {
    ciudad: height.ciudad,
    lugar: `${height.rio}, ${height.provincia}`,
    altura: formatHeightMeters(centimeters),
    estado: status === null ? null : { nivel: status.level, texto: status.label },
    aviso_dato_viejo: height.aviso_dato_viejo,
    movimientos: movementsOf(height),
    lectura: readingLine(height),
    niveles: chart === null ? formatReferenceLevelsLine(levels) : null,
    grafico: chart,
    sin_grafico: missing,
    aviso: height.aviso,
  };
}

function chartOutcome({ height, history }: RiverCardInput): ChartOutcome {
  if (history === null) {
    return withoutChart(HISTORY_ERROR_TEXT);
  }
  if (history.lecturas.length === 0) {
    return withoutChart(HISTORY_EMPTY_PERIOD_TEXT);
  }
  if (!endsAtHeight(history, height)) {
    return withoutChart(CHART_MISMATCH_TEXT);
  }
  const chart = buildCardChart(history, levelsOf(height));
  return chart === null ? withoutChart(HISTORY_EMPTY_PERIOD_TEXT) : { chart, missing: null };
}

function withoutChart(missing: string): ChartOutcome {
  return { chart: null, missing };
}

/**
 * The height and the history come from two INA addresses that are renewed apart, so either can
 * hold a newer reading than the other. A line that ends elsewhere would contradict the height.
 */
function endsAtHeight(history: HistoryAnswer, height: CurrentHeightAnswer): boolean {
  const last = history.lecturas.at(-1);
  return (
    isSameReading(height, history.lectura_actual) &&
    last?.fecha === height.fecha &&
    last.altura_m === height.altura_m
  );
}

function isSameReading(left: MeasurementAnswer, right: MeasurementAnswer | null): boolean {
  return (
    right !== null &&
    left.altura_m === right.altura_m &&
    left.fecha === right.fecha &&
    left.hora_art === right.hora_art &&
    left.fuente === right.fuente
  );
}

function levelsOf(height: CurrentHeightAnswer): CityLevels | null {
  const { nivel_alerta_m: alert, nivel_evacuacion_m: evacuation } = height;
  return alert === null || evacuation === null
    ? null
    : { alertCm: toCentimeters(alert), evacuationCm: toCentimeters(evacuation) };
}

/** Each line names its source: they cover different spans and can point opposite ways. */
function movementsOf(height: CurrentHeightAnswer): CardMovement[] {
  return [
    movementOf(height.variacion_prefectura, PREFECTURA_SHORT_NAME),
    movementOf(height.variacion_ina, INA_SOURCE_LABEL),
  ].filter((movement) => movement !== null);
}

function movementOf(line: string | null, source: string): CardMovement | null {
  return line === null ? null : { sentido: directionOf(line), texto: `${line} (${source})` };
}

function directionOf(line: string): CardDirection {
  if (RISE_WORDS.some((word) => line.startsWith(word))) {
    return "sube";
  }
  return FALL_WORDS.some((word) => line.startsWith(word)) ? "baja" : "igual";
}

function readingLine({ fuente, fecha, hora_art: clock }: MeasurementAnswer): string {
  const day = formatDayMonth(fecha);
  const when = clock === null ? day : `${day} ${clock} ${SOURCE_LINE_ART_MARKER}`;
  return `${fuente}${SOURCE_LINE_SEPARATOR}${when}`;
}

function toCentimeters(meters: number): number {
  return Math.round(meters * CENTIMETERS_PER_METER);
}
