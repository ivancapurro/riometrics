const SIGLA_CODES = ["INA", "NOAA"] as const;

export type SiglaCode = (typeof SIGLA_CODES)[number];

type SiglaEntry = {
  label: string;
  explanation: string;
};

const SIGLAS: Record<SiglaCode, SiglaEntry> = {
  INA: {
    label: "INA (Instituto Nacional del Agua)",
    explanation:
      "el organismo del Estado argentino que mide la altura de los ríos. De ahí salen las alturas, los niveles de alerta y la tendencia.",
  },
  NOAA: {
    label: "NOAA",
    explanation: "la agencia de clima de Estados Unidos (de ahí sale el dato de El Niño y La Niña)",
  },
};

const NON_CODE_CHARACTERS = /[^A-Za-z0-9]+/;

export function siglaLabel(code: SiglaCode): string {
  return SIGLAS[code].label;
}

/** One glossary line per sigla that appears as a word in any of the texts, in glossary order. */
export function glossaryLinesFor(texts: readonly string[]): string[] {
  const words = new Set(texts.flatMap((text) => text.split(NON_CODE_CHARACTERS)));
  return SIGLA_CODES.filter((code) => words.has(code)).map(glossaryLine);
}

function glossaryLine(code: SiglaCode): string {
  const { label, explanation } = SIGLAS[code];
  return `${label}: ${explanation}`;
}
