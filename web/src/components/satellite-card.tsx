import { useState } from "react";

import {
  SATELLITE_ALL_ERROR_TEXT,
  SATELLITE_ATTRIBUTION_LEAD,
  SATELLITE_ATTRIBUTION_SEPARATOR,
  SATELLITE_CAPTION_TEXT,
  SATELLITE_LEAD,
  SATELLITE_NEGATIVE_NOTE_TEXT,
  SATELLITE_TITLE,
  SATELLITE_VIEW_LINK_LEAD,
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
      <p className="satellite-card-lead">{SATELLITE_LEAD}</p>
      <SatelliteCompare view={view} failures={failures} onImageError={onImageError} />
      <SatelliteLabels view={view} />
      <SatelliteAttribution view={view} />
      <p className="satellite-card-caption">{SATELLITE_CAPTION_TEXT}</p>
      {view.showsNegativeNote ? (
        <p className="satellite-card-note">{SATELLITE_NEGATIVE_NOTE_TEXT}</p>
      ) : null}
      <p className="satellite-card-source">{view.sourceLine}</p>
    </>
  );
}

function SatelliteLabels({ view }: { view: SatelliteView }) {
  return (
    <div className="satellite-labels">
      <p className="satellite-label satellite-label-dry">{view.dry.label}</p>
      <p className="satellite-label satellite-label-flood">{view.flood.label}</p>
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
      {")"}
    </p>
  );
}

function SatelliteViewLink({ image }: { image: SatelliteImageView }) {
  return (
    <a href={image.worldviewUrl} target="_blank" rel="noopener noreferrer">
      {`${SATELLITE_VIEW_LINK_LEAD} ${image.date}`}
    </a>
  );
}
