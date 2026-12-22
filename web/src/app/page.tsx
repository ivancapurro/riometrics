import { BrandLogo } from "../components/brand-logo";
import { CityPage } from "../components/city-page";
import { DEFAULT_CITY_SLUG } from "../lib/constants";
import { loadCitySnapshot, resolveSnapshotPhase } from "../lib/load-city-snapshot";
import { loadEnsoCard } from "../lib/load-enso-card";
import { loadSatelliteManifest } from "../lib/satellite-data";
import { serverFetch } from "../lib/server-fetch";

export const revalidate = 1800;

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
      <BrandLogo />
      <CityPage enso={enso} satelliteManifest={satelliteManifest} snapshot={snapshot} />
    </>
  );
}
