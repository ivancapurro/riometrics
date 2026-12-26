import { cityGroupsByRiver } from "../lib/cities";
import { cityPath } from "../lib/city-metadata";
import { CITY_LINKS_TITLE } from "../lib/constants";
import type { City } from "../lib/types";

export type CityLinksProps = {
  current?: City;
};

/** Search engines follow links, not `<select>` options, so every city page is linked from here. */
export function CityLinks({ current }: CityLinksProps) {
  return (
    <nav className="city-links" aria-labelledby="city-links-title" data-testid="city-links">
      <h2 id="city-links-title" className="city-links-title">
        {CITY_LINKS_TITLE}
      </h2>
      <div className="city-links-rivers">
        {cityGroupsByRiver().map((group) => (
          <div key={group.river}>
            <h3 className="city-links-river">{group.river}</h3>
            <ul className="city-links-list">
              {group.cities.map((city) => (
                <li key={city.slug}>
                  <a
                    href={cityPath(city.slug)}
                    aria-current={city.slug === current?.slug ? "page" : undefined}
                  >
                    {city.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
