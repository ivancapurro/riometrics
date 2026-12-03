import { notFound } from "next/navigation";

import { BrandLogo } from "../../../components/brand-logo";
import { CityPage } from "../../../components/city-page";
import { findCity } from "../../../lib/cities";
import { CITIES } from "../../../lib/constants";
import { loadCitySnapshot, resolveSnapshotPhase } from "../../../lib/load-city-snapshot";
import { loadEnsoCard } from "../../../lib/load-enso-card";
import { loadSatelliteManifest } from "../../../lib/satellite-data";

export const revalidate = 1800;
export const dynamicParams = false;

export function generateStaticParams(): Array<{ slug: string }> {
  return CITIES.map((city) => ({ slug: city.slug }));
}

type CityRoutePageProps = {
  params: Promise<{ slug: string }>;
};

function serverFetch(input: string, init: RequestInit): Promise<Response> {
  const { cache: _cache, ...rest } = init;
  return globalThis.fetch(input, rest);
}

export default async function CityRoutePage({ params }: CityRoutePageProps) {
  const { slug } = await params;
  if (findCity(slug) === null) {
    notFound();
  }
  const [snapshot, enso, satelliteManifest] = await Promise.all([
    loadCitySnapshot({
      slug,
      phase: resolveSnapshotPhase(process.env),
      fetch: serverFetch,
      now: () => new Date(),
    }),
    loadEnsoCard({ fetch: serverFetch }),
    Promise.resolve(loadSatelliteManifest()),
  ]);
  return (
    <>
      <BrandLogo />
      <CityPage
        enso={enso}
        satelliteManifest={satelliteManifest}
        fixedCity={snapshot.city}
        snapshot={snapshot}
      />
    </>
  );
}
