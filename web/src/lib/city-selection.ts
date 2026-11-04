import { defaultCity, findCity } from "./cities";
import { CITY_QUERY_PARAM } from "./constants";
import type { City } from "./types";

export type StartingCityInput = {
  search: string;
  stored: string | null;
};

/** URL first, then the last city chosen on this browser, then the default. */
export function startingCity(input: StartingCityInput): City {
  return findCity(cityParam(input.search)) ?? findCity(input.stored) ?? defaultCity();
}

export function searchWithCity(search: string, city: City): string {
  const params = new URLSearchParams(search);
  params.set(CITY_QUERY_PARAM, city.slug);
  return `?${params.toString()}`;
}

function cityParam(search: string): string | null {
  return new URLSearchParams(search).get(CITY_QUERY_PARAM);
}
