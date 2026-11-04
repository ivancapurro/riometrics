import { CityPage } from "../components/city-page";
import { ClimateOutlook } from "../components/climate-outlook";
import { BRAND_NAME } from "../lib/constants";

export default function HomePage() {
  return (
    <>
      <p className="brand">{BRAND_NAME}</p>
      <CityPage />
      <ClimateOutlook />
    </>
  );
}
