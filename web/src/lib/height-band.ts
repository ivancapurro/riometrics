import { formatDayMonth } from "./calendar-date";

export type HeightBandStationSlug = "corrientes" | "paso-de-la-patria";
export type HeightBandLevel = "below" | "normal" | "high" | "alert" | "evacuation";

export type HeightBandView = {
  level: HeightBandLevel;
  label: string;
  detailLine: string;
  sourceLine: string | null;
};

type HeightBandRule = {
  level: HeightBandLevel;
  label: string;
  detail: string;
  minInclusiveCm?: number;
  maxExclusiveCm?: number;
};

export const HEIGHT_BAND_SOURCE_TEXT = "Umbrales: Prefectura e INA (Inst. Nacional del Agua)";

export const HEIGHT_BAND_COPY_STRINGS = [
  HEIGHT_BAND_SOURCE_TEXT,
  "Río bajo. Ojo con bancos y piedras si salís a navegar.",
  "Nivel habitual para la costa, la navegación y los balnearios. La habilitación de las playas la decide la municipalidad.",
  "Río alto. Puede faltar playa y la costa baja empieza a mojarse.",
  "Río en nivel de alerta. Atención en la costa baja.",
  "Río en nivel de alerta. Atención en la costa baja; Prefectura puede cerrar el puerto y el paso.",
  "Río en nivel de evacuación. Hay evacuaciones en barrios bajos y la costanera y los balnearios suelen estar bajo agua.",
] as const;

export const HEIGHT_BAND_RULES: Record<HeightBandStationSlug, readonly HeightBandRule[]> = {
  corrientes: [
    {
      level: "below",
      label: "Bajo",
      detail: "Río bajo. Ojo con bancos y piedras si salís a navegar.",
      maxExclusiveCm: 300,
    },
    {
      level: "normal",
      label: "Normal",
      detail:
        "Nivel habitual para la costa, la navegación y los balnearios. La habilitación de las playas la decide la municipalidad.",
      minInclusiveCm: 300,
      maxExclusiveCm: 550,
    },
    {
      level: "high",
      label: "Alto",
      detail: "Río alto. Puede faltar playa y la costa baja empieza a mojarse.",
      minInclusiveCm: 550,
      maxExclusiveCm: 650,
    },
    {
      level: "alert",
      label: "Alerta",
      detail: "Río en nivel de alerta. Atención en la costa baja.",
      minInclusiveCm: 650,
      maxExclusiveCm: 700,
    },
    {
      level: "evacuation",
      label: "Evacuación",
      detail:
        "Río en nivel de evacuación. Hay evacuaciones en barrios bajos y la costanera y los balnearios suelen estar bajo agua.",
      minInclusiveCm: 700,
    },
  ],
  "paso-de-la-patria": [
    {
      level: "below",
      label: "Bajo",
      detail: "Río bajo. Ojo con bancos y piedras si salís a navegar.",
      maxExclusiveCm: 260,
    },
    {
      level: "normal",
      label: "Normal",
      detail:
        "Nivel habitual para la costa, la navegación y los balnearios. La habilitación de las playas la decide la municipalidad.",
      minInclusiveCm: 260,
      maxExclusiveCm: 550,
    },
    {
      level: "high",
      label: "Alto",
      detail: "Río alto. Puede faltar playa y la costa baja empieza a mojarse.",
      minInclusiveCm: 550,
      maxExclusiveCm: 650,
    },
    {
      level: "alert",
      label: "Alerta",
      detail:
        "Río en nivel de alerta. Atención en la costa baja; Prefectura puede cerrar el puerto y el paso.",
      minInclusiveCm: 650,
      maxExclusiveCm: 700,
    },
    {
      level: "evacuation",
      label: "Evacuación",
      detail:
        "Río en nivel de evacuación. Hay evacuaciones en barrios bajos y la costanera y los balnearios suelen estar bajo agua.",
      minInclusiveCm: 700,
    },
  ],
} as const satisfies Record<HeightBandStationSlug, readonly HeightBandRule[]>;

export function stationSlugForHeightBand(slug: string): HeightBandStationSlug | null {
  switch (slug) {
    case "corrientes":
    case "paso-de-la-patria":
      return slug;
    default:
      return null;
  }
}

export function formatHeightBandView(
  stationSlug: HeightBandStationSlug | null,
  centimeters: number,
  calendarDate: string,
  isStale: boolean,
): HeightBandView | null {
  if (stationSlug === null) {
    return null;
  }
  const rule = heightBandRule(stationSlug, centimeters);
  if (rule === null) {
    return null;
  }
  return {
    level: rule.level,
    label: rule.label,
    detailLine: isStale ? `Medido el ${formatDayMonth(calendarDate)}` : rule.detail,
    sourceLine: HEIGHT_BAND_SOURCE_TEXT,
  };
}

function heightBandRule(
  stationSlug: HeightBandStationSlug,
  centimeters: number,
): HeightBandRule | null {
  const rules = HEIGHT_BAND_RULES[stationSlug];
  for (const rule of rules) {
    if (rule.minInclusiveCm !== undefined && centimeters < rule.minInclusiveCm) {
      continue;
    }
    if (rule.maxExclusiveCm !== undefined && centimeters >= rule.maxExclusiveCm) {
      continue;
    }
    return rule;
  }
  return null;
}
