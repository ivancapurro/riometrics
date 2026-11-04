import { cityGroupsByRiver } from "../lib/cities";
import type { City } from "../lib/types";

const CITY_SELECT_ID = "city-select";

export type CitySelectProps = {
  selected: City;
  onChoose: (slug: string) => void;
};

export function CitySelect({ selected, onChoose }: CitySelectProps) {
  return (
    <div className="city-picker">
      <label htmlFor={CITY_SELECT_ID} className="city-picker-label">
        Ciudad
      </label>
      <select
        id={CITY_SELECT_ID}
        className="city-select"
        value={selected.slug}
        onChange={(event) => onChoose(event.target.value)}
        data-testid="city-select"
      >
        {cityGroupsByRiver().map((group) => (
          <optgroup key={group.river} label={group.river}>
            {group.cities.map((city) => (
              <option key={city.slug} value={city.slug}>
                {city.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
