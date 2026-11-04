import { describe, expect, test } from "vitest";
import { requireCity } from "../test/builders";
import {
  cityDocumentTitle,
  cityGroupsByRiver,
  cityHeadline,
  cityRiverLine,
  defaultCity,
  findCity,
} from "./cities";
import { CITIES } from "./constants";

const PARANA = "Río Paraná";
const PARAGUAY = "Río Paraguay";
const URUGUAY = "Río Uruguay";

describe("the city catalog", () => {
  test("every city has its own slug and its own series id", () => {
    const slugs = CITIES.map((city) => city.slug);
    const seriesIds = CITIES.map((city) => city.seriesId);

    expect(new Set(slugs).size).toBe(CITIES.length);
    expect(new Set(seriesIds).size).toBe(CITIES.length);
  });

  test("the default city is Paso de la Patria, on the Paraná, on series 18", () => {
    expect(defaultCity()).toMatchObject({
      slug: "paso-de-la-patria",
      name: "Paso de la Patria",
      river: PARANA,
      seriesId: 18,
    });
  });

  test("alert sits below evacuation in every city that has levels", () => {
    for (const city of CITIES) {
      if (city.levels !== null) {
        expect(city.levels.alertCm).toBeLessThan(city.levels.evacuationCm);
      }
    }
  });

  test("the Paraná cities read the 14-day central forecast, Formosa its 8-day one", () => {
    const withForecast = CITIES.filter((city) => city.forecast !== null);

    expect(withForecast.map((city) => city.slug)).toEqual([
      "paso-de-la-patria",
      "corrientes",
      "barranqueras",
      "goya",
      "parana",
      "santa-fe",
      "rosario",
      "formosa",
    ]);
    expect(findCity("formosa")?.forecast).toMatchObject({
      format: "tabprono-paraguay",
      horizonDays: 8,
    });
    expect(findCity("rosario")?.forecast).toMatchObject({
      format: "tabprono-central",
      horizonDays: 14,
    });
  });

  test("Paso de la Patria borrows the Corrientes forecast, and says so", () => {
    expect(findCity("paso-de-la-patria")?.forecast?.stationName).toBe("Corrientes");
    expect(findCity("paso-de-la-patria")?.forecast?.stationId).toBe(19);
  });

  test("the Uruguay cities have no forecast on purpose", () => {
    const uruguay = CITIES.filter((city) => city.river === URUGUAY);

    expect(uruguay.map((city) => city.slug)).toEqual([
      "santo-tome",
      "paso-de-los-libres",
      "concordia",
      "concepcion-del-uruguay",
      "gualeguaychu",
    ]);
    for (const city of uruguay) {
      expect(city.forecast).toBeNull();
    }
  });
});

describe("cityGroupsByRiver", () => {
  test("groups the cities by river, in catalog order", () => {
    const groups = cityGroupsByRiver();

    expect(groups.map((group) => group.river)).toEqual([PARANA, PARAGUAY, URUGUAY]);
    expect(groups[1]?.cities.map((city) => city.name)).toEqual(["Formosa"]);
    expect(groups.reduce((total, group) => total + group.cities.length, 0)).toBe(CITIES.length);
  });
});

describe("findCity", () => {
  test("returns the city for a known slug and null for anything else", () => {
    expect(findCity("goya")?.name).toBe("Goya");
    expect(findCity("Goya")).toBeNull();
    expect(findCity("goya ")).toBeNull();
    expect(findCity("")).toBeNull();
    expect(findCity(null)).toBeNull();
  });
});

describe("cityRiverLine", () => {
  test("reads the river and the province under the city name", () => {
    expect(cityRiverLine(requireCity("paso-de-la-patria"))).toBe("Río Paraná, Corrientes");
  });
});

describe("the city headline and the document title", () => {
  test("the headline names the city and the document title adds the brand", () => {
    const city = requireCity("paso-de-la-patria");

    expect(cityHeadline(city)).toBe("Altura del río en Paso de la Patria");
    expect(cityDocumentTitle(city)).toBe("Altura del río en Paso de la Patria | Riometrics");
  });

  test("the longest city name is kept whole in the headline", () => {
    expect(cityHeadline(requireCity("concepcion-del-uruguay"))).toBe(
      "Altura del río en Concepción del Uruguay",
    );
  });
});
