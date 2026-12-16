import { describe, expect, test } from "vitest";
import { requireCity } from "../test/builders";
import { satelliteDataFixture } from "../test/satellite-fixture";
import { formatHeightMeters } from "./height-centimeters";
import {
  SATELLITE_LAYOUTS,
  type SatelliteImageView,
  type SatelliteView,
  satelliteViewFor,
} from "./satellite";
import { imagePercent, isInsideImage } from "./satellite-geo";

const NBSP = "\u00A0";
const CITIES_WITH_PAIR = [
  "paso-de-la-patria",
  "corrientes",
  "barranqueras",
  "santa-fe",
  "parana",
  "rosario",
] as const;

describe("the city to pair mapping", () => {
  test.each(CITIES_WITH_PAIR)("%s shows a satellite view", (slug) => {
    expect(satelliteViewFor(requireCity(slug), satelliteDataFixture)).not.toBeNull();
  });

  test("the cities without a pair get no satellite section at all", () => {
    const withPair = new Set<string>(CITIES_WITH_PAIR);
    const withoutPair = satelliteDataFixture.cities.filter((city) => !withPair.has(city.slug));

    for (const city of withoutPair) {
      expect(satelliteViewFor(requireCity(city.slug), satelliteDataFixture), city.slug).toBeNull();
    }
  });

  test("a city outside the catalog gets no satellite section", () => {
    const unknown = { ...requireCity("goya"), slug: "ciudad-inventada" };

    expect(satelliteViewFor(unknown, satelliteDataFixture)).toBeNull();
  });

  test("every layout keeps its pins inside its bbox", () => {
    for (const layout of SATELLITE_LAYOUTS) {
      for (const pin of layout.pins) {
        expect(
          isInsideImage(imagePercent(layout.bbox, pin.at)),
          `${layout.slug} / ${pin.name}`,
        ).toBe(true);
      }
    }
  });
});

describe("the view of a city", () => {
  test("the lead and labels follow the approved copy", () => {
    const view = pairView("paso-de-la-patria");
    const city = cityData("paso-de-la-patria");
    const latest = city.latest;
    if (latest === null) {
      throw new Error("Missing latest reference for paso-de-la-patria");
    }
    const normal = normalEntry(city);

    expect(view.lead).toBe("Cómo está el río ahora comparado con un nivel normal para esta época.");
    expect(view.latest.title).toBe("Última imagen");
    expect(view.normal.title).toBe("Nivel normal");
    expect(view.latest.heightText).toBe(formatHeightMeters(latest.heightCm));
    expect(view.normal.heightText).toBe(formatHeightMeters(normal.heightCm));
    expect(view.latest.summary).toBe(
      `${view.latest.date} · ${formatHeightMeters(latest.heightCm)}`,
    );
    expect(view.normal.summary).toBe(
      `${view.normal.date} · ${formatHeightMeters(normal.heightCm)}`,
    );
  });

  test("the compare label names the two dates it compares", () => {
    const view = pairView("paso-de-la-patria");
    const city = cityData("paso-de-la-patria");
    const latest = city.latest;
    if (latest === null) {
      throw new Error("Missing latest reference for paso-de-la-patria");
    }
    const normal = normalEntry(city);

    expect(view.compareLabel).toBe(
      `Comparar la última imagen del ${latest.date} con el nivel normal del ${normal.date}`,
    );
  });

  test("the footer uses the month, the mediana, and the series id", () => {
    const view = pairView("paso-de-la-patria");
    const city = cityData("paso-de-la-patria");
    const normal = normalEntry(city);

    expect(view.normalMonthLabel).toBe("noviembre");
    expect(view.normalMedianText).toBe(formatHeightMeters(normal.medianCm));
    expect(view.seriesId).toBe(18);
    expect(view.sourceLine).toBe("alturas INA (Inst. Nacional del Agua), serie 18");
  });

  test("the alt text names the place, the date, and the city height", () => {
    const view = pairView("paso-de-la-patria");

    expect(view.latest.alt).toBe(
      `Imagen de satélite del río Paraná en Paso de la Patria y Corrientes, ${view.latest.date}. Altura en Paso de la Patria: 7,20${NBSP}m.`,
    );
    expect(view.normal.alt).toContain(`Altura en Paso de la Patria: 3,78${NBSP}m.`);
  });

  test("the pins stay in the image and keep the river label", () => {
    const view = pairView("corrientes");

    expect(view.pins.map((pin) => pin.name)).toEqual(["Paso de la Patria", "Corrientes"]);
    expect(view.riverLabel.name).toBe("río Paraná");
  });
});

function cityData(slug: (typeof CITIES_WITH_PAIR)[number]) {
  const city = satelliteDataFixture.cities.find((item) => item.slug === slug);
  if (city === undefined) {
    throw new Error(`Missing satellite city data for ${slug}`);
  }
  return city;
}

function pairView(slug: (typeof CITIES_WITH_PAIR)[number]): SatelliteView & {
  latest: SatelliteImageView;
  normal: SatelliteImageView;
} {
  const view = satelliteViewFor(requireCity(slug), satelliteDataFixture);
  if (view === null || view.latest === null || view.normal === null) {
    throw new Error(`Missing satellite view for ${slug}`);
  }
  return view as SatelliteView & { latest: SatelliteImageView; normal: SatelliteImageView };
}

function normalEntry(city: ReturnType<typeof cityData>) {
  const normal = city.normals.find((item) => item.month === satelliteDataFixture.referenceMonth);
  if (normal === undefined) {
    throw new Error(`Missing normal reference for ${city.slug}`);
  }
  return normal;
}
