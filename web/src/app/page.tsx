import { ClimateOutlook } from "../components/climate-outlook";
import { RiverBoard } from "../components/river-board";
import { PAGE_TITLE } from "../lib/constants";

export default function HomePage() {
  return (
    <>
      <h1 className="river-title">{PAGE_TITLE}</h1>
      <RiverBoard />
      <ClimateOutlook />
    </>
  );
}
