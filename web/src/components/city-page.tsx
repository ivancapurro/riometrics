"use client";

import { cityDocumentTitle, cityHeadline, cityRiverLine } from "../lib/cities";
import type { EnsoCardView } from "../lib/enso-copy";
import { pageSourceLines } from "../lib/page-sources";
import { loadingPageView } from "../lib/river-page-view";
import type { City } from "../lib/types";
import { CitySelect } from "./city-select";
import { EnsoCard } from "./enso-card";
import { RiverBoard } from "./river-board";
import { RiverStatusPage } from "./river-status-page";
import { SatelliteCard } from "./satellite-card";
import { SourcesFooter } from "./sources-footer";
import { useCitySelection } from "./use-city-selection";

export type CityPageProps = {
  enso: EnsoCardView | null;
};

export function CityPage({ enso }: CityPageProps) {
  const { city, resolved, choose } = useCitySelection();
  return (
    <>
      <title>{cityDocumentTitle(city)}</title>
      <CitySelect selected={city} onChoose={choose} />
      <CityHeading city={city} />
      {resolved ? (
        <RiverBoard key={`river-${city.slug}`} city={city} enso={enso} />
      ) : (
        <AwaitingCity enso={enso} />
      )}
      <SatelliteCard key={`satellite-${city.slug}`} city={city} />
      <SourcesFooter lines={pageSourceLines(city, enso)} />
    </>
  );
}

function AwaitingCity({ enso }: { enso: EnsoCardView | null }) {
  return (
    <>
      <RiverStatusPage view={loadingPageView()} onRetry={() => undefined} />
      <EnsoCard card={enso} />
    </>
  );
}

function CityHeading({ city }: { city: City }) {
  return (
    <header className="city-heading">
      <h1 className="city-title">{cityHeadline(city)}</h1>
      <p className="city-river">{cityRiverLine(city)}</p>
    </header>
  );
}
