import { useEffect, useState } from "react";

import { defaultCity, findCity } from "../lib/cities";
import { searchWithCity, startingCity } from "../lib/city-selection";
import { browserCityStore, readLastCity, rememberCity } from "../lib/city-storage";
import type { City } from "../lib/types";

export type CitySelection = {
  city: City;
  resolved: boolean;
  choose: (slug: string) => void;
};

/** The server and the first client render show the default city; the URL and storage decide after mount. */
export function useCitySelection(): CitySelection {
  const [city, setCity] = useState<City>(defaultCity);
  const [resolved, setResolved] = useState(false);
  useEffect(() => {
    const store = browserCityStore();
    setCity(startingCity({ search: window.location.search, stored: readLastCity(store) }));
    setResolved(true);
  }, []);
  return {
    city,
    resolved,
    choose: (slug) => {
      const next = findCity(slug) ?? defaultCity();
      setCity(next);
      replaceCityInUrl(next);
      rememberCity(browserCityStore(), next.slug);
    },
  };
}

function replaceCityInUrl(city: City): void {
  const { pathname, search, hash } = window.location;
  const nextUrl = `${pathname}${searchWithCity(search, city)}${hash}`;
  window.history.replaceState(window.history.state, "", nextUrl);
}
