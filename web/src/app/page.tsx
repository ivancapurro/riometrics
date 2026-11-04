import { BrandLogo } from "../components/brand-logo";
import { CityPage } from "../components/city-page";
import { loadEnsoCard } from "../lib/load-enso-card";

export default async function HomePage() {
  const enso = await loadEnsoCard({
    fetch: (input, init) => globalThis.fetch(input, init),
  });
  return (
    <>
      <BrandLogo />
      <CityPage enso={enso} />
    </>
  );
}
