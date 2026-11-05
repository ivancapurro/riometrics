import { BrandLogo } from "../components/brand-logo";
import { CityPage } from "../components/city-page";
import { loadEnsoCard } from "../lib/load-enso-card";
import { loadSatelliteManifest } from "../lib/satellite-data";

export default async function HomePage() {
  const [enso, satelliteManifest] = await Promise.all([
    loadEnsoCard({
      fetch: (input, init) => globalThis.fetch(input, init),
    }),
    Promise.resolve(loadSatelliteManifest()),
  ]);
  return (
    <>
      <BrandLogo />
      <CityPage enso={enso} satelliteManifest={satelliteManifest} />
    </>
  );
}
