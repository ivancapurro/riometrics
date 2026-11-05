import { useState } from "react";

import { SATELLITE_ALL_ERROR_TEXT, SATELLITE_TITLE } from "../lib/constants";
import {
  type SatelliteImageView,
  type SatelliteView,
  satelliteFooterText,
  satelliteViewFor,
} from "../lib/satellite";
import type { City } from "../lib/types";
import { SatelliteCompare, type SatelliteFailures, type SatelliteSide } from "./satellite-compare";

const NO_FAILURES: SatelliteFailures = { latest: false, normal: false };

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
  const visibleImage = hasVisibleImage(view, failures);
  return (
    <>
      <p className="satellite-card-lead">{view.lead}</p>
      <SatelliteCompare view={view} failures={failures} onImageError={onImageError} />
      {visibleImage ? <SatelliteLabels view={view} failures={failures} /> : null}
      {visibleImage ? <SatelliteFooter view={view} /> : null}
    </>
  );
}

function hasVisibleImage(view: SatelliteView, failures: SatelliteFailures): boolean {
  return (view.latest !== null && !failures.latest) || (view.normal !== null && !failures.normal);
}

function SatelliteLabels({ view, failures }: { view: SatelliteView; failures: SatelliteFailures }) {
  return (
    <div className="satellite-labels">
      <SideLabel side="latest" image={view.latest} failed={failures.latest} />
      <SideLabel side="normal" image={view.normal} failed={failures.normal} />
    </div>
  );
}

function SideLabel({
  side,
  image,
  failed,
}: {
  side: SatelliteSide;
  image: SatelliteImageView | null;
  failed: boolean;
}) {
  return (
    <div className={`satellite-label satellite-label-${side}`}>
      {image === null || failed ? (
        <p className="satellite-label-summary satellite-label-warning">
          {SATELLITE_ALL_ERROR_TEXT}
        </p>
      ) : (
        <>
          <p className="satellite-label-title">{image.title}</p>
          <p className="satellite-label-summary">
            <a href={image.worldviewUrl} target="_blank" rel="noopener noreferrer">
              {image.summary}
            </a>
          </p>
        </>
      )}
    </div>
  );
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
