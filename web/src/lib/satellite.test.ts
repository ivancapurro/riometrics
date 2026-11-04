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
};

const EXPECTED: readonly ExpectedCity[] = [
  {
    slug: "paso-de-la-patria",
    dryLabel: `◀ Bajante · 0,42${NBSP}m`,
    floodLabel: `Crecida · 7,64${NBSP}m ▶`,
    sourceLine: "alturas INA, serie 18",
  },
  {
    slug: "corrientes",
    dryLabel: `◀ Bajante · 0,07${NBSP}m`,
    floodLabel: `Crecida · 7,37${NBSP}m ▶`,
    sourceLine: "alturas INA, serie 19",
  },
  {
    slug: "barranqueras",
    dryLabel: `◀ Bajante · 0,10${NBSP}m`,
    floodLabel: `Crecida · 7,21${NBSP}m ▶`,
    sourceLine: "alturas INA, serie 20",
  },
  {
    slug: "santa-fe",
    dryLabel: `◀ Bajante · -0,22${NBSP}m`,
    floodLabel: `Crecida · 6,31${NBSP}m ▶`,
    sourceLine: "alturas INA, serie 30",
  },
  {
    slug: "parana",
    dryLabel: `◀ Bajante · -0,42${NBSP}m`,
    floodLabel: `Crecida · 5,97${NBSP}m ▶`,
    sourceLine: "alturas INA, serie 29",
  },
  {
    slug: "rosario",
    dryLabel: `◀ Bajante · -0,30${NBSP}m`,
    floodLabel: `Crecida · 5,42${NBSP}m ▶`,
    sourceLine: "alturas INA, serie 34",
  },
];

describe("the city to pair mapping", () => {
  test.each(EXPECTED)("$slug shows its pair with its own heights and INA series", (expected) => {
    const view = satelliteViewFor(requireCity(expected.slug));

    expect(view?.dry.label).toBe(expected.dryLabel);
    expect(view?.flood.label).toBe(expected.floodLabel);
    expect(view?.sourceLine).toBe(expected.sourceLine);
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

  test("each side's label has its arrow on the side it points to", () => {
    for (const expected of EXPECTED) {
      const view = satelliteViewFor(requireCity(expected.slug));

      expect(view?.dry.label.startsWith("◀ Bajante")).toBe(true);
      expect(view?.flood.label.endsWith(`m ▶`)).toBe(true);
    }
  });
});

describe("the view of a city", () => {
  test("the lead names the city and the years of both images", () => {
    expect(satelliteViewFor(requireCity("paso-de-la-patria"))?.lead).toBe(
      "Paso de la Patria con el río bajo (2022) y crecido (2016). Mové la barra.",
    );
    expect(satelliteViewFor(requireCity("corrientes"))?.lead).toBe(
      "Corrientes con el río bajo (2022) y crecido (2016). Mové la barra.",
    );
  });

  test("the years are the ones of the dates, for the link text", () => {
    const view = satelliteViewFor(requireCity("santa-fe"));

    expect(view?.dry.year).toBe("2022");
    expect(view?.flood.year).toBe("2016");
  });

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
});

describe("the places on the image", () => {
  test("Paso's image marks Paso de la Patria and Corrientes, with the river label", () => {
    const view = satelliteViewFor(requireCity("corrientes"));

    expect(view?.pins.map((pin) => pin.name)).toEqual(["Paso de la Patria", "Corrientes"]);
    expect(view?.riverLabel.name).toBe("río Paraná");
  });

  test("the Santa Fe pair marks Santa Fe and Paraná, and Rosario marks only Rosario", () => {
    expect(satelliteViewFor(requireCity("parana"))?.pins.map((pin) => pin.name)).toEqual([
      "Santa Fe",
      "Paraná",
    ]);
    expect(satelliteViewFor(requireCity("rosario"))?.pins.map((pin) => pin.name)).toEqual([
      "Rosario",
    ]);
  });
});
