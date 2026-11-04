import { BRAND_NAME, CITIES, CITY_HEADLINE_LEAD, DEFAULT_CITY_SLUG } from "./constants";
import { CityCatalogError } from "./errors";
import type { City } from "./types";

export type CityGroup = {
  river: string;
  cities: readonly City[];
};

export function findCity(slug: string | null): City | null {
  if (slug === null) {
    return null;
  }
  return CITIES.find((city) => city.slug === slug) ?? null;
}

export function defaultCity(): City {
  const city = findCity(DEFAULT_CITY_SLUG);
  if (city === null) {
    throw new CityCatalogError(`Default city ${DEFAULT_CITY_SLUG} is not in CITIES`);
  }
  return city;
}

export function cityGroupsByRiver(): CityGroup[] {
  const rivers = [...new Set(CITIES.map((city) => city.river))];
  return rivers.map((river) => ({
    river,
    cities: CITIES.filter((city) => city.river === river),
  }));
}

export function cityRiverLine(city: City): string {
  return `${city.river}, ${city.province}`;
}

export function cityHeadline(city: City): string {
  return `${CITY_HEADLINE_LEAD} ${city.name}`;
}

export function cityDocumentTitle(city: City): string {
  return `${cityHeadline(city)} | ${BRAND_NAME}`;
}
