"use client";

import { type ReactNode, useState } from "react";

import { cityDocumentTitle, cityHeadline, cityRiverLine } from "../lib/cities";
import {
  CITY_OFFICIAL_REFERRAL_TEXT,
  DEFAULT_CITY_SLUG,
  UNOFFICIAL_NOTICE_TEXT,
} from "../lib/constants";
import type { EnsoCardView } from "../lib/enso-copy";
import { HOME_META_TITLE } from "../lib/home-metadata";
import type { CitySnapshot } from "../lib/load-city-snapshot";
import { pageSourceLines } from "../lib/page-sources";
import { loadingPageView } from "../lib/river-page-view";
import { satelliteViewFor } from "../lib/satellite";
import type { SatelliteManifest } from "../lib/satellite-data";
import type { City, RiverPageView } from "../lib/types";
import { CityLinks } from "./city-links";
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
  const citySnapshot = snapshotOf(city, snapshot);
  return (
    <>
      {fixedCity === undefined ? <title>{homeDocumentTitle(city)}</title> : null}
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
          snapshot={citySnapshot}
          onDayChange={setSelectedDay}
          onUpstreamStrip={setHasUpstreamStrip}
        />
      ) : (
        <AwaitingCity snapshot={citySnapshot} />
      )}
      <RainForecast />
      <SatelliteCard view={satelliteView} />
      <EnsoCard card={enso} />
      <CityLinks current={fixedCity} />
      <SourcesFooter lines={pageSourceLines(city, enso, satelliteManifest)} />
    </>
  );
}

/** `/` is about every river until another city is chosen, so it does not compete with a city page. */
function homeDocumentTitle(city: City): string {
  return city.slug === DEFAULT_CITY_SLUG ? HOME_META_TITLE : cityDocumentTitle(city);
}

/** `/` ships the default city's snapshot; it must never paint under another city. */
function snapshotOf(city: City, snapshot: CitySnapshot | undefined): CitySnapshot | undefined {
  return snapshot?.city.slug === city.slug ? snapshot : undefined;
}

function AwaitingCity({ snapshot }: { snapshot?: CitySnapshot }) {
  return <RiverStatusPage view={awaitingView(snapshot)} onRetry={() => undefined} />;
}

function awaitingView(snapshot: CitySnapshot | undefined): RiverPageView {
  return snapshot?.view.kind === "reading" ? snapshot.view : loadingPageView();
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
