import type { Metadata } from "next";

import { BrandLogo } from "../components/brand-logo";
import { CityPage } from "../components/city-page";
import { JsonLd } from "../components/json-ld";
import { DEFAULT_CITY_SLUG } from "../lib/constants";
import { buildHomeJsonLd } from "../lib/home-jsonld";
import { buildHomeMetadata } from "../lib/home-metadata";
import { loadCitySnapshot, resolveSnapshotPhase } from "../lib/load-city-snapshot";
import { loadEnsoCard } from "../lib/load-enso-card";
import { loadSatelliteManifest } from "../lib/satellite-data";
import { serverFetch } from "../lib/server-fetch";

export const revalidate = 1800;
export const metadata: Metadata = buildHomeMetadata();

export default async function HomePage() {
  const [snapshot, enso, satelliteManifest] = await Promise.all([
    loadCitySnapshot({
      slug: DEFAULT_CITY_SLUG,
      phase: resolveSnapshotPhase(process.env),
      fetch: serverFetch,
      now: () => new Date(),
    }),
    loadEnsoCard({ fetch: serverFetch }),
    Promise.resolve(loadSatelliteManifest()),
  ]);
  return (
    <>
      <JsonLd data={buildHomeJsonLd()} />
      <BrandLogo />
      <CityPage enso={enso} satelliteManifest={satelliteManifest} snapshot={snapshot} />
    </>
  );
}
