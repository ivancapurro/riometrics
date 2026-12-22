import { CENTIMETERS_PER_METER, HISTORY_GAP_TEXT } from "../constants";
import { formatHistoryPeriodLabel, formatHistorySummary, historyLevelMarks } from "../history-copy";
import { chartFloorCm } from "../reference-levels";
import type { DayHeightAnswer, HistoryAnswer } from "../river-query-answers";
import { buildSeriesPlot, type PlacedXY, type SeriesPlot } from "../series-chart-geometry";
import type { CityLevels } from "../types";

export type CardLevelName = "alerta" | "evacuacion";
export type CardTextRole = "eje" | "valor" | CardLevelName;
export type CardTextAnchor = "start" | "middle" | "end";

export type CardChartText = {
  rol: CardTextRole;
  ancla: CardTextAnchor;
  x: number;
  y: number;
  texto: string;
};

export type CardChartLevel = {
  nivel: CardLevelName;
  y: number;
  /** Top of the shaded zone, which goes from the level's line up. */
  zona_y: number;
};

/** The page's own plot, reduced to what the card draws. Positions are in the drawing's units. */
export type CardChart = {
  titulo: string;
  resumen: string;
  nota: string | null;
  fuente: string;
  ancho: number;
  alto: number;
  izquierda: number;
  derecha: number;
  base: number;
  grilla: readonly number[];
  niveles: readonly CardChartLevel[];
  /** One line per run of days without a gap, each as the "x,y x,y" of an SVG polyline. */
  lineas: readonly string[];
  ultimo: { x: number; y: number };
  textos: readonly CardChartText[];
};

const LEVEL_NAMES: readonly CardLevelName[] = ["alerta", "evacuacion"];
const POSITION_DECIMALS = 1;

/** Null when the period has no readings. */
export function buildCardChart(
  history: HistoryAnswer,
  levels: CityLevels | null,
): CardChart | null {
  const plot = buildSeriesPlot({
    points: history.lecturas.map((day) => ({ date: day.fecha, value: toCentimeters(day) })),
    levels: historyLevelMarks(levels),
    yMaxAtLeast: chartFloorCm(levels),
    domainStart: history.desde,
    domainEnd: history.hasta,
  });
  if (plot.latest === null || history.maximo === null || history.minimo === null) {
    return null;
  }
  return {
    titulo: `Últimos ${formatHistoryPeriodLabel(history.dias)}`,
    resumen: formatHistorySummary({
      maximum: toExtreme(history.maximo),
      minimum: toExtreme(history.minimo),
    }),
    nota: history.faltan_dias ? HISTORY_GAP_TEXT : null,
    fuente: `Fuente: ${history.fuente}.`,
    ancho: plot.width,
    alto: plot.height,
    izquierda: position(plot.plotLeft),
    derecha: position(plot.plotRight),
    base: position(plot.plotBottom),
    grilla: plot.grid.map((line) => position(line.y)),
    niveles: chartLevels(plot),
    lineas: plot.segments.map((segment) => polyline(segment.points)),
    ultimo: { x: position(plot.latest.x), y: position(plot.latest.y) },
    textos: chartTexts(plot),
  };
}

function chartLevels(plot: SeriesPlot): CardChartLevel[] {
  return plot.levels.map((level, order) => ({
    nivel: levelName(level.index),
    y: position(level.y),
    zona_y: position(plot.zones[order]?.top ?? level.y),
  }));
}

function chartTexts(plot: SeriesPlot): CardChartText[] {
  const texts: CardChartText[] = [
    ...plot.yLabels.map((item) => chartText(item, { rol: "eje", ancla: "end" })),
    ...plot.xLabels.map((item) => chartText(item, { rol: "eje", ancla: "middle" })),
    ...plot.levelLabels.map((item) =>
      chartText(item, { rol: levelName(item.index), ancla: "start" }),
    ),
  ];
  return plot.valueLabel === null
    ? texts
    : [...texts, chartText(plot.valueLabel, { rol: "valor", ancla: "middle" })];
}

function chartText(
  placed: PlacedXY & { label: string },
  style: Pick<CardChartText, "rol" | "ancla">,
): CardChartText {
  return { ...style, x: position(placed.x), y: position(placed.y), texto: placed.label };
}

function levelName(index: number): CardLevelName {
  return LEVEL_NAMES[index] ?? "alerta";
}

function polyline(points: readonly PlacedXY[]): string {
  return points.map((point) => `${position(point.x)},${position(point.y)}`).join(" ");
}

function position(value: number): number {
  return Number(value.toFixed(POSITION_DECIMALS));
}

function toExtreme(day: DayHeightAnswer): { date: string; centimeters: number } {
  return { date: day.fecha, centimeters: toCentimeters(day) };
}

function toCentimeters(day: DayHeightAnswer): number {
  return Math.round(day.altura_m * CENTIMETERS_PER_METER);
}
