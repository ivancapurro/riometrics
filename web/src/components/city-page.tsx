"use client";

import { cityDocumentTitle, cityHeadline, cityRiverLine } from "../lib/cities";
import { loadingPageView } from "../lib/river-page-view";
import type { City } from "../lib/types";
import { CitySelect } from "./city-select";
import { RiverBoard } from "./river-board";
import { RiverStatusPage } from "./river-status-page";
import { useCitySelection } from "./use-city-selection";

export function CityPage() {
  const { city, resolved, choose } = useCitySelection();
  return (
    <>
      <title>{cityDocumentTitle(city)}</title>
      <CitySelect selected={city} onChoose={choose} />
      <CityHeading city={city} />
      {resolved ? <RiverBoard key={city.slug} city={city} /> : <AwaitingCity />}
    </>
  );
}

function AwaitingCity() {
  return <RiverStatusPage view={loadingPageView()} onRetry={() => undefined} />;
}

function CityHeading({ city }: { city: City }) {
  return (
    <header className="city-heading">
      <h1 className="city-title">{cityHeadline(city)}</h1>
      <p className="city-river">{cityRiverLine(city)}</p>
    </header>
  );
}
