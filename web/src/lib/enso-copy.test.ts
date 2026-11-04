import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

import { ENSO_NOT_A_FORECAST_TEXT } from "./constants";
import { buildEnsoCard, type EnsoCardView } from "./enso-copy";
import { type EnsoDiscussion, type EnsoOutlook, parseEnsoDiscussion } from "./enso-discussion";
import type { EnsoPhase } from "./enso-phase";
import { parseLatestRoni } from "./enso-roni";

const EL_NINO_STRONG_RONI = 1.97;
const DISCUSSION_FIXTURE = "noaa-ensodisc-2026-11-04.shtml";
const RONI_FIXTURE = "noaa-roni-2026-11-04.txt";
const BANNED_TERMS = /\b(RONI|ONI|ENSO)\b|anomal|índice|grado/i;

function fixtureText(name: string): string {
  return readFileSync(new URL(`../test/fixtures/${name}`, import.meta.url), "utf8");
}

function discussionFactory(overrides: Partial<EnsoDiscussion> = {}): EnsoDiscussion {
  return {
    statusName: "El Niño Advisory",
    issuedOn: { day: 8, month: 10, year: 2026 },
    outlook: { percent: 83, endMonth: 3, endYear: 2027 },
    nextOn: { day: 12, month: 11, year: 2026 },
    ...overrides,
  };
}

function cardFor(
  phase: EnsoPhase,
  roni: number | null,
  discussion: EnsoDiscussion = discussionFactory(),
): EnsoCardView {
  return buildEnsoCard({ reading: { phase, discussion }, roni });
}

function outlookOf(percent: number): EnsoOutlook {
  return { percent, endMonth: 3, endYear: 2027 };
}

function outlookParagraph(card: EnsoCardView): string | undefined {
  return card.paragraphs.find((text) => text.startsWith("Es "));
}

describe("the El Niño card at the status published on 4/11/2026", () => {
  test("reads the NOAA fixtures and builds the approved texts", () => {
    const discussion = parseEnsoDiscussion(fixtureText(DISCUSSION_FIXTURE));
    const roni = parseLatestRoni(fixtureText(RONI_FIXTURE));

    const card = buildEnsoCard({ reading: { phase: "el-nino-advisory", discussion }, roni });

    expect(card).toEqual({
      title: "El Niño: está activo y es fuerte",
      paragraphs: [
        "El océano Pacífico está mucho más caliente que lo normal. Cuando pasa eso, en el Litoral suele llover más y el Paraná tiende a crecer en los meses siguientes.",
        "Es muy probable (más de 8 de cada 10) que siga así hasta marzo de 2027.",
        ENSO_NOT_A_FORECAST_TEXT,
      ],
      sourceLine: "Dato de NOAA (EE. UU.), actualizado el 8/10. Próxima actualización: 12/11.",
    });
  });
});

describe("each NOAA status has its own text", () => {
  test("La Niña Advisory says the ocean is colder and names the 2020 to 2022 drought", () => {
    const card = cardFor("la-nina-advisory", -1.2);

    expect(card.title).toBe("La Niña: está activa y es moderada");
    expect(card.paragraphs[0]).toBe(
      "El océano Pacífico está más frío que lo normal. Cuando pasa eso, en el Litoral suele llover menos y el Paraná tiende a bajar, como en la bajante de 2020 a 2022.",
    );
  });

  test.each([
    [
      "el-nino-watch",
      "El Niño podría llegar en los próximos meses",
      "Si llega, en el Litoral suele llover más y el Paraná tiende a crecer.",
    ],
    [
      "la-nina-watch",
      "La Niña podría llegar en los próximos meses",
      "Si llega, en el Litoral suele llover menos y el Paraná tiende a bajar.",
    ],
    ["ended", "El Niño (o La Niña) se terminó", "El Pacífico vuelve a lo normal."],
    [
      "neutral",
      "Ni El Niño ni La Niña: nada fuera de lo normal",
      "El Pacífico está en valores normales, así que no empuja al río ni para arriba ni para abajo.",
    ],
  ] as const)("%s has the title and first paragraph of the approved copy", (phase, title, body) => {
    const card = cardFor(phase, null);

    expect(card.title).toBe(title);
    expect(card.paragraphs[0]).toBe(body);
    expect(card.paragraphs.at(-1)).toBe(ENSO_NOT_A_FORECAST_TEXT);
  });

  test("a watch never shows the outlook line, even when NOAA gives a percentage", () => {
    const card = cardFor("el-nino-watch", null);

    expect(outlookParagraph(card)).toBeUndefined();
    expect(card.paragraphs).toHaveLength(2);
  });
});

describe("the strength word, from the absolute RONI", () => {
  test.each([
    [1.97, "fuerte"],
    [1.5, "fuerte"],
    [-1.6, "fuerte"],
    [1.49, "moderado"],
    [1.0, "moderado"],
    [0.99, "débil"],
    [0.1, "débil"],
  ])("RONI %s gives El Niño es %s", (roni, word) => {
    expect(cardFor("el-nino-advisory", roni).title).toBe(`El Niño: está activo y es ${word}`);
  });

  test("La Niña takes the feminine moderate form", () => {
    expect(cardFor("la-nina-advisory", -1.2).title).toBe("La Niña: está activa y es moderada");
  });

  test("without a RONI value the title keeps the status and drops the strength", () => {
    expect(cardFor("el-nino-advisory", null).title).toBe("El Niño: está activo");
    expect(cardFor("la-nina-advisory", null).title).toBe("La Niña: está activa");
  });
});

describe("the outlook line", () => {
  test.each([
    [83, "Es muy probable (más de 8 de cada 10) que siga así hasta marzo de 2027."],
    [80, "Es muy probable (8 de cada 10) que siga así hasta marzo de 2027."],
    [70, "Es muy probable (7 de cada 10) que siga así hasta marzo de 2027."],
    [69, "Es probable (más de 6 de cada 10) que siga así hasta marzo de 2027."],
    [50, "Es probable (5 de cada 10) que siga así hasta marzo de 2027."],
  ])("%s%% reads as the approved words", (percent, line) => {
    const card = cardFor(
      "el-nino-advisory",
      1.97,
      discussionFactory({ outlook: outlookOf(percent) }),
    );

    expect(outlookParagraph(card)).toBe(line);
  });

  test("below 50% there is no line at all", () => {
    const card = cardFor("el-nino-advisory", 1.97, discussionFactory({ outlook: outlookOf(49) }));

    expect(outlookParagraph(card)).toBeUndefined();
  });

  test("without an outlook from NOAA there is no line", () => {
    const card = cardFor("la-nina-advisory", -1.2, discussionFactory({ outlook: null }));

    expect(outlookParagraph(card)).toBeUndefined();
    expect(card.paragraphs).toHaveLength(2);
  });

  test("the season ends in the Spanish month of its last month", () => {
    const card = cardFor(
      "el-nino-advisory",
      1.97,
      discussionFactory({ outlook: { percent: 83, endMonth: 12, endYear: 2026 } }),
    );

    expect(outlookParagraph(card)).toContain("hasta diciembre de 2026.");
  });
});

describe("the source line", () => {
  test("names NOAA, with the issue day and month without a year and without padding", () => {
    const card = cardFor(
      "el-nino-advisory",
      1.97,
      discussionFactory({ issuedOn: { day: 3, month: 11, year: 2026 }, nextOn: null }),
    );

    expect(card.sourceLine).toBe("Dato de NOAA (EE. UU.), actualizado el 3/11.");
  });
});

describe("the card's words", () => {
  const PHASES: readonly EnsoPhase[] = [
    "el-nino-advisory",
    "la-nina-advisory",
    "el-nino-watch",
    "la-nina-watch",
    "ended",
    "neutral",
  ];

  test.each(PHASES)("%s shows no siglas and no technical words", (phase) => {
    const card = cardFor(phase, EL_NINO_STRONG_RONI);
    const words = [card.title, ...card.paragraphs, card.sourceLine].join(" ");

    expect(words).not.toMatch(BANNED_TERMS);
  });
});
