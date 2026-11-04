"use client";

import { cityRiverLine } from "../lib/cities";
import type { City } from "../lib/types";
import { CitySelect } from "./city-select";
import { RiverBoard } from "./river-board";
import { useCitySelection } from "./use-city-selection";

export function CityPage() {
  const { city, choose } = useCitySelection();
  return (
    <>
      <CitySelect selected={city} onChoose={choose} />
      <CityHeading city={city} />
      <RiverBoard key={city.slug} city={city} />
    </>
  );
}

function CityHeading({ city }: { city: City }) {
  return (
    <header className="city-heading">
      <h1 className="city-title">{city.name}</h1>
      <p className="city-river">{cityRiverLine(city)}</p>
    </header>
  );
}
