"use client";

import { type ReactNode, useState } from "react";

import { cityDocumentTitle, cityHeadline, cityRiverLine } from "../lib/cities";
import { CITY_OFFICIAL_REFERRAL_TEXT, UNOFFICIAL_NOTICE_TEXT } from "../lib/constants";
import type { EnsoCardView } from "../lib/enso-copy";
import type { CitySnapshot } from "../lib/load-city-snapshot";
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
  fixedCity?: City;
  snapshot?: CitySnapshot;
};

export function CityPage({ enso, satelliteManifest, fixedCity, snapshot }: CityPageProps) {
  const { city, resolved, choose } = useCitySelection(fixedCity);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [hasUpstreamStrip, setHasUpstreamStrip] = useState(false);
  const satelliteView = satelliteViewFor(city, satelliteManifest);
  return (
    <>
      {fixedCity === undefined ? <title>{cityDocumentTitle(city)}</title> : null}
      <MobileNav
        city={city}
        day={selectedDay}
        hasEnso={enso !== null}
        hasSatellite={satelliteView !== null}
        hasUpstreamStrip={hasUpstreamStrip}
      />
      <CitySelect selected={city} onChoose={choose} />
      <CityHeading city={city} notice={fixedCity !== undefined ? <CityNotice /> : undefined} />
      {resolved ? (
        <RiverBoard
          key={`river-${city.slug}`}
          city={city}
          snapshot={snapshot}
          onDayChange={setSelectedDay}
          onUpstreamStrip={setHasUpstreamStrip}
        />
      ) : (
        <AwaitingCity />
      )}
      <RainForecast />
      <SatelliteCard view={satelliteView} />
      <EnsoCard card={enso} />
      <SourcesFooter lines={pageSourceLines(city, enso, satelliteManifest)} />
    </>
  );
}

function AwaitingCity() {
  return <RiverStatusPage view={loadingPageView()} onRetry={() => undefined} />;
}

function CityHeading({ city, notice }: { city: City; notice?: ReactNode }) {
  return (
    <header className="city-heading">
      <h1 className="city-title">{cityHeadline(city)}</h1>
      <p className="city-river">{cityRiverLine(city)}</p>
      {notice}
    </header>
  );
}

function CityNotice() {
  return (
    <p className="city-notice" data-testid="city-notice">
      {UNOFFICIAL_NOTICE_TEXT} {CITY_OFFICIAL_REFERRAL_TEXT}
    </p>
  );
}
