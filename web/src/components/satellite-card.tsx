import { useState } from "react";

import {
  SATELLITE_ALL_ERROR_TEXT,
  SATELLITE_ATTRIBUTION_LEAD,
  SATELLITE_ATTRIBUTION_SEPARATOR,
  SATELLITE_CLOUD_TEXT,
  SATELLITE_TITLE,
} from "../lib/constants";
import { type SatelliteImageView, type SatelliteView, satelliteViewFor } from "../lib/satellite";
import type { City } from "../lib/types";
import { SatelliteCompare, type SatelliteFailures, type SatelliteSide } from "./satellite-compare";

const NO_FAILURES: SatelliteFailures = { dry: false, flood: false };

export type SatelliteCardProps = {
  city: City;
};

export function SatelliteCard({ city }: SatelliteCardProps) {
  const view = satelliteViewFor(city);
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
  if (failures.dry && failures.flood) {
    return (
      <p className="satellite-card-error" data-testid="satellite-error-all">
        {SATELLITE_ALL_ERROR_TEXT}
      </p>
    );
  }
  return (
    <>
      <p className="satellite-card-lead">{view.lead}</p>
      <SatelliteCompare view={view} failures={failures} onImageError={onImageError} />
      <SatelliteLabels view={view} />
      <SatelliteAttribution view={view} />
    </>
  );
}

function SatelliteLabels({ view }: { view: SatelliteView }) {
  return (
    <div className="satellite-labels">
      <SideLabel side="dry" image={view.dry} />
      <SideLabel side="flood" image={view.flood} />
    </div>
  );
}

function SideLabel({ side, image }: { side: SatelliteSide; image: SatelliteImageView }) {
  return (
    <div className={`satellite-label satellite-label-${side}`}>
      <p className="satellite-label-height">{image.label}</p>
      <p className="satellite-label-date">{image.date}</p>
    </div>
  );
}

function SatelliteAttribution({ view }: { view: SatelliteView }) {
  return (
    <p className="satellite-attribution">
      {`${SATELLITE_ATTRIBUTION_LEAD} (`}
      <SatelliteViewLink image={view.dry} />
      {SATELLITE_ATTRIBUTION_SEPARATOR}
      <SatelliteViewLink image={view.flood} />
      {`)${SATELLITE_ATTRIBUTION_SEPARATOR}${view.sourceLine}${SATELLITE_ATTRIBUTION_SEPARATOR}${SATELLITE_CLOUD_TEXT}`}
    </p>
  );
}

function SatelliteViewLink({ image }: { image: SatelliteImageView }) {
  return (
    <a href={image.worldviewUrl} target="_blank" rel="noopener noreferrer">
      {image.year}
    </a>
  );
}
