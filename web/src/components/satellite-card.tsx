import { useState } from "react";

import { SATELLITE_TITLE } from "../lib/constants";
import { type SatelliteView, satelliteFooterText } from "../lib/satellite";
import { SatelliteCompare, type SatelliteFailures, type SatelliteSide } from "./satellite-compare";

const NO_FAILURES: SatelliteFailures = { latest: false, normal: false };

export type SatelliteCardProps = {
  view: SatelliteView | null;
};

export function SatelliteCard({ view }: SatelliteCardProps) {
  const [failures, markFailed] = useImageFailures();
  if (view === null) {
    return null;
  }
  return (
    <section
      className="satellite-card"
      aria-labelledby="satellite-card-title"
      data-testid="satellite-card"
    >
      <h2 id="satellite-card-title" className="satellite-card-title">
        {SATELLITE_TITLE}
      </h2>
      <SatelliteBody view={view} failures={failures} onImageError={markFailed} />
    </section>
  );
}

function useImageFailures(): [SatelliteFailures, (side: SatelliteSide) => void] {
  const [failures, setFailures] = useState<SatelliteFailures>(NO_FAILURES);
  const markFailed = (side: SatelliteSide) => {
    setFailures((current) => ({ ...current, [side]: true }));
  };
  return [failures, markFailed];
}

type SatelliteBodyProps = {
  view: SatelliteView;
  failures: SatelliteFailures;
  onImageError: (side: SatelliteSide) => void;
};

function SatelliteBody({ view, failures, onImageError }: SatelliteBodyProps) {
  const visibleImage = hasVisibleImage(view, failures);
  return (
    <>
      <p className="satellite-card-lead">{view.lead}</p>
      <SatelliteCompare view={view} failures={failures} onImageError={onImageError} />
      {visibleImage ? <SatelliteFooter view={view} /> : null}
    </>
  );
}

function hasVisibleImage(view: SatelliteView, failures: SatelliteFailures): boolean {
  return (view.latest !== null && !failures.latest) || (view.normal !== null && !failures.normal);
}

function SatelliteFooter({ view }: { view: SatelliteView }) {
  if (view.normalMonthLabel === null || view.normalMedianText === null) {
    return null;
  }
  return (
    <p className="satellite-attribution">
      {satelliteFooterText(view.normalMonthLabel, view.normalMedianText, view.seriesId)}
    </p>
  );
}
