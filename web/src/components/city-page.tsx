"use client";

import { useState } from "react";

import { cityDocumentTitle, cityHeadline, cityRiverLine } from "../lib/cities";
import type { EnsoCardView } from "../lib/enso-copy";
import { pageSourceLines } from "../lib/page-sources";
import { loadingPageView } from "../lib/river-page-view";
import { satelliteViewFor } from "../lib/satellite";
import type { SatelliteManifest } from "../lib/satellite-data";
import type { City } from "../lib/types";
import { CitySelect } from "./city-select";
import { EnsoCard } from "./enso-card";
import { MobileNav } from "./mobile-nav";
import { RainForecast } from "./rain-forecast";
import { RiverBoard } from "./river-board";
import { RiverStatusPage } from "./river-status-page";
import { SatelliteCard } from "./satellite-card";
import { SourcesFooter } from "./sources-footer";
import { useCitySelection } from "./use-city-selection";

export type CityPageProps = {
  enso: EnsoCardView | null;
  satelliteManifest: SatelliteManifest;
};

export function CityPage({ enso, satelliteManifest }: CityPageProps) {
  const { city, resolved, choose } = useCitySelection();
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const satelliteView = satelliteViewFor(city, satelliteManifest);
  return (
    <>
      <title>{cityDocumentTitle(city)}</title>
      <MobileNav
        city={city}
        day={selectedDay}
        hasEnso={enso !== null}
        hasSatellite={satelliteView !== null}
      />
      <CitySelect selected={city} onChoose={choose} />
      <CityHeading city={city} />
      {resolved ? (
        <RiverBoard
          key={`river-${city.slug}`}
          city={city}
          enso={enso}
          onDayChange={setSelectedDay}
        />
      ) : (
        <AwaitingCity enso={enso} />
      )}
      <RainForecast />
      <SatelliteCard view={satelliteView} />
      <SourcesFooter lines={pageSourceLines(city, enso, satelliteManifest)} />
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
