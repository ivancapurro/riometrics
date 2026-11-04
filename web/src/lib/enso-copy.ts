import {
  ENSO_LIKELY_PERCENT,
  ENSO_MODERATE_RONI,
  ENSO_NEXT_UPDATE_LEAD,
  ENSO_NOT_A_FORECAST_TEXT,
  ENSO_SOURCE_LEAD,
  ENSO_STRONG_RONI,
  ENSO_VERY_LIKELY_PERCENT,
} from "./constants";
import type { EnsoDiscussion, EnsoOutlook, NoaaDate } from "./enso-discussion";
import type { EnsoPhase } from "./enso-phase";
import { spanishMonthName } from "./months";

export type EnsoCardView = {
  title: string;
  paragraphs: string[];
  sourceLine: string;
};

export type EnsoReading = {
  phase: EnsoPhase;
  discussion: EnsoDiscussion;
};

export type EnsoCardInput = {
  reading: EnsoReading;
  roni: number | null;
};

type EnsoEvent = {
  name: string;
  active: string;
  moderate: string;
};

const EL_NINO: EnsoEvent = { name: "El Niño", active: "activo", moderate: "moderado" };
const LA_NINA: EnsoEvent = { name: "La Niña", active: "activa", moderate: "moderada" };
const CHANCE_GROUP = 10;

type PhaseCopy = {
  title: (roni: number | null) => string;
  body: string;
  showsOutlook: boolean;
};

const PHASE_COPY: Record<EnsoPhase, PhaseCopy> = {
  "el-nino-advisory": {
    title: (roni) => advisoryTitle(EL_NINO, roni),
    body: "El océano Pacífico está mucho más caliente que lo normal. Cuando pasa eso, en el Litoral suele llover más y el Paraná tiende a crecer en los meses siguientes.",
    showsOutlook: true,
  },
  "la-nina-advisory": {
    title: (roni) => advisoryTitle(LA_NINA, roni),
    body: "El océano Pacífico está más frío que lo normal. Cuando pasa eso, en el Litoral suele llover menos y el Paraná tiende a bajar, como en la bajante de 2020 a 2022.",
    showsOutlook: true,
  },
  "el-nino-watch": {
    title: () => `${EL_NINO.name} podría llegar en los próximos meses`,
    body: "Si llega, en el Litoral suele llover más y el Paraná tiende a crecer.",
    showsOutlook: false,
  },
  "la-nina-watch": {
    title: () => `${LA_NINA.name} podría llegar en los próximos meses`,
    body: "Si llega, en el Litoral suele llover menos y el Paraná tiende a bajar.",
    showsOutlook: false,
  },
  ended: {
    title: () => "El Niño (o La Niña) se terminó",
    body: "El Pacífico vuelve a lo normal.",
    showsOutlook: false,
  },
  neutral: {
    title: () => "Ni El Niño ni La Niña: nada fuera de lo normal",
    body: "El Pacífico está en valores normales, así que no empuja al río ni para arriba ni para abajo.",
    showsOutlook: false,
  },
};

export function buildEnsoCard(input: EnsoCardInput): EnsoCardView {
  const copy = PHASE_COPY[input.reading.phase];
  const { discussion } = input.reading;
  return {
    title: copy.title(input.roni),
    paragraphs: [copy.body, ...outlineLines(copy, discussion.outlook), ENSO_NOT_A_FORECAST_TEXT],
    sourceLine: sourceLine(discussion),
  };
}

function advisoryTitle(event: EnsoEvent, roni: number | null): string {
  const title = `${event.name}: está ${event.active}`;
  return roni === null ? title : `${title} y es ${strengthWord(event, roni)}`;
}

function strengthWord(event: EnsoEvent, roni: number): string {
  const size = Math.abs(roni);
  if (size >= ENSO_STRONG_RONI) {
    return "fuerte";
  }
  if (size >= ENSO_MODERATE_RONI) {
    return event.moderate;
  }
  return "débil";
}

function outlineLines(copy: PhaseCopy, outlook: EnsoOutlook | null): string[] {
  if (!copy.showsOutlook || outlook === null) {
    return [];
  }
  const line = outlookLine(outlook);
  return line === null ? [] : [line];
}

function outlookLine(outlook: EnsoOutlook): string | null {
  const likelihood = likelihoodWord(outlook.percent);
  if (likelihood === null) {
    return null;
  }
  const season = `${spanishMonthName(outlook.endMonth)} de ${outlook.endYear}`;
  return `Es ${likelihood} (${chanceText(outlook.percent)}) que siga así hasta ${season}.`;
}

function likelihoodWord(percent: number): string | null {
  if (percent >= ENSO_VERY_LIKELY_PERCENT) {
    return "muy probable";
  }
  if (percent >= ENSO_LIKELY_PERCENT) {
    return "probable";
  }
  return null;
}

function chanceText(percent: number): string {
  const groups = Math.floor(percent / CHANCE_GROUP);
  return percent % CHANCE_GROUP === 0 ? `${groups} de cada 10` : `más de ${groups} de cada 10`;
}

function sourceLine(discussion: EnsoDiscussion): string {
  const issued = dayAndMonth(discussion.issuedOn);
  const next =
    discussion.nextOn === null
      ? ""
      : ` ${ENSO_NEXT_UPDATE_LEAD} ${dayAndMonth(discussion.nextOn)}.`;
  return `${ENSO_SOURCE_LEAD} ${issued}.${next}`;
}

function dayAndMonth(date: NoaaDate): string {
  return `${date.day}/${date.month}`;
}
