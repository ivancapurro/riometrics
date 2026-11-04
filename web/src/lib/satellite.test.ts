import { describe, expect, test } from "vitest";

import { requireCity } from "../test/builders";
import { CITIES } from "./constants";
import { satelliteViewFor } from "./satellite";
import type { City } from "./types";

const NBSP = "\u00A0";
const CITIES_WITH_PAIR = [
  "paso-de-la-patria",
  "corrientes",
  "barranqueras",
  "parana",
  "santa-fe",
  "rosario",
] as const;

type ExpectedCity = {
  slug: string;
  dryLabel: string;
  floodLabel: string;
  sourceLine: string;
  showsNegativeNote: boolean;
};

const EXPECTED: readonly ExpectedCity[] = [
  {
    slug: "paso-de-la-patria",
    dryLabel: `Bajante · 22/01/2022 · Paso de la Patria 0,42${NBSP}m`,
    floodLabel: `Crecida · 22/01/2016 · Paso de la Patria 7,64${NBSP}m`,
    sourceLine: "Alturas: INA, serie 18.",
    showsNegativeNote: false,
  },
  {
    slug: "corrientes",
    dryLabel: `Bajante · 22/01/2022 · Corrientes 0,07${NBSP}m`,
    floodLabel: `Crecida · 22/01/2016 · Corrientes 7,37${NBSP}m`,
    sourceLine: "Alturas: INA, serie 19.",
    showsNegativeNote: false,
  },
  {
    slug: "barranqueras",
    dryLabel: `Bajante · 22/01/2022 · Barranqueras 0,10${NBSP}m`,
    floodLabel: `Crecida · 22/01/2016 · Barranqueras 7,21${NBSP}m`,
    sourceLine: "Alturas: INA, serie 20.",
    showsNegativeNote: false,
  },
  {
    slug: "santa-fe",
    dryLabel: `Bajante · 13/01/2022 · Santa Fe -0,22${NBSP}m`,
    floodLabel: `Crecida · 22/01/2016 · Santa Fe 6,31${NBSP}m`,
    sourceLine: "Alturas: INA, serie 30.",
    showsNegativeNote: true,
  },
  {
    slug: "parana",
    dryLabel: `Bajante · 13/01/2022 · Paraná -0,42${NBSP}m`,
    floodLabel: `Crecida · 22/01/2016 · Paraná 5,97${NBSP}m`,
    sourceLine: "Alturas: INA, serie 29.",
    showsNegativeNote: true,
  },
  {
    slug: "rosario",
    dryLabel: `Bajante · 11/01/2022 · Rosario -0,30${NBSP}m`,
    floodLabel: `Crecida · 27/01/2016 · Rosario 5,42${NBSP}m`,
    sourceLine: "Alturas: INA, serie 34.",
    showsNegativeNote: true,
  },
];

describe("the city to pair mapping", () => {
  test.each(EXPECTED)("$slug shows its pair with its own heights and INA series", (expected) => {
    const view = satelliteViewFor(requireCity(expected.slug));

    expect(view?.dry.label).toBe(expected.dryLabel);
    expect(view?.flood.label).toBe(expected.floodLabel);
    expect(view?.sourceLine).toBe(expected.sourceLine);
    expect(view?.showsNegativeNote).toBe(expected.showsNegativeNote);
  });

  test("the six cities with a pair are exactly the ones in the PO document", () => {
    const withPair = CITIES.filter((city) => satelliteViewFor(city) !== null).map(
      (city) => city.slug,
    );

    expect(withPair).toEqual(CITIES_WITH_PAIR);
  });

  test("the cities without a pair get no satellite section at all", () => {
    const withoutPair = CITIES.filter(
      (city) => !CITIES_WITH_PAIR.some((slug) => slug === city.slug),
    );

    expect(withoutPair.map((city) => city.slug)).toEqual([
      "goya",
      "formosa",
      "santo-tome",
      "paso-de-los-libres",
      "concordia",
      "concepcion-del-uruguay",
      "gualeguaychu",
    ]);
    for (const city of withoutPair) {
      expect(satelliteViewFor(city), city.slug).toBeNull();
    }
  });

  test("a city outside the catalog gets no satellite section", () => {
    const unknown: City = { ...requireCity("goya"), slug: "ciudad-inventada" };

    expect(satelliteViewFor(unknown)).toBeNull();
  });
});

describe("the heights", () => {
  test("show a comma and two decimals, and a negative sign below zero", () => {
    const santaFe = satelliteViewFor(requireCity("santa-fe"));

    expect(santaFe?.dry.label).toContain(`-0,22${NBSP}m`);
    expect(santaFe?.flood.label).toContain(`6,31${NBSP}m`);
  });

  test("every height in a label or alt text has its date beside it", () => {
    for (const expected of EXPECTED) {
      const view = satelliteViewFor(requireCity(expected.slug));

      expect(view?.dry.label).toMatch(/\d{2}\/\d{2}\/\d{4} · /);
      expect(view?.flood.label).toMatch(/\d{2}\/\d{2}\/\d{4} · /);
    }
  });
});

describe("the view of a city", () => {
  test("the compare label names both dates", () => {
    const view = satelliteViewFor(requireCity("paso-de-la-patria"));

    expect(view?.compareLabel).toBe("Comparar bajante del 22/01/2022 y crecida del 22/01/2016");
  });

  test("each image alt text names the place, the date, and the city's own height", () => {
    const view = satelliteViewFor(requireCity("paso-de-la-patria"));

    expect(view?.dry.alt).toBe(
      `Imagen de satélite del río Paraná en Paso de la Patria y Corrientes, 22/01/2022. Altura en Paso de la Patria: 0,42${NBSP}m.`,
    );
    expect(view?.flood.alt).toContain("Altura en Paso de la Patria: 7,64");
  });

  test("Corrientes gets the pair's images with its own heights in the alt text", () => {
    const view = satelliteViewFor(requireCity("corrientes"));

    expect(view?.dry.imagePath).toBe("/satelite/wv_paso_2022-01-22.jpg");
    expect(view?.dry.alt).toContain(`Altura en Corrientes: 0,07${NBSP}m.`);
  });

  test("Paraná shares Santa Fe's images but reads its own heights", () => {
    const santaFe = satelliteViewFor(requireCity("santa-fe"));
    const parana = satelliteViewFor(requireCity("parana"));

    expect(parana?.dry.imagePath).toBe(santaFe?.dry.imagePath);
    expect(parana?.flood.imagePath).toBe(santaFe?.flood.imagePath);
    expect(parana?.dry.label).toContain(`-0,42${NBSP}m`);
    expect(santaFe?.dry.label).toContain(`-0,22${NBSP}m`);
  });

  test("the negative note only shows when a displayed height is negative", () => {
    expect(satelliteViewFor(requireCity("paso-de-la-patria"))?.showsNegativeNote).toBe(false);
    expect(satelliteViewFor(requireCity("rosario"))?.showsNegativeNote).toBe(true);
  });
});
