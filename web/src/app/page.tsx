import { RiverStatusPage } from "../components/river-status-page";
import { EXAMPLE_DATA_LABEL } from "../lib/constants";
import { buildRiverPageView } from "../lib/river-page-view";
import { SAMPLE_NOW, SAMPLE_READING, SAMPLE_VERIFICATION } from "../lib/sample-page";

export default function HomePage() {
  const view = buildRiverPageView(SAMPLE_READING, SAMPLE_NOW, SAMPLE_VERIFICATION);
  return (
    <>
      <h1 className="sr-only">Río en Paso de la Patria</h1>
      <p className="example-badge">{EXAMPLE_DATA_LABEL}</p>
      <RiverStatusPage view={view} />
    </>
  );
}
