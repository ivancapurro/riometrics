import {
  SATELLITE_ALL_ERROR_TEXT,
  SATELLITE_IMAGE_HEIGHT,
  SATELLITE_IMAGE_WIDTH,
} from "../lib/constants";
import type { SatelliteImageView, SatelliteMarker, SatelliteView } from "../lib/satellite";

export type SatelliteSide = "latest" | "normal";

export type SatelliteFailures = Readonly<Record<SatelliteSide, boolean>>;

export type SatelliteCompareProps = {
  view: SatelliteView;
  failures: SatelliteFailures;
  onImageError: (side: SatelliteSide) => void;
};

const PERCENT_UNIT = "%";
const SIDES = ["normal", "latest"] as const satisfies readonly SatelliteSide[];

export function SatelliteCompare({ view, failures, onImageError }: SatelliteCompareProps) {
  const hasVisibleImage =
    (view.latest !== null && !failures.latest) || (view.normal !== null && !failures.normal);
  if (!hasVisibleImage) {
    return (
      <div className="satellite-pair">
        <p className="satellite-error">{SATELLITE_ALL_ERROR_TEXT}</p>
      </div>
    );
  }
  return (
    <fieldset className="satellite-pair" aria-label={view.compareLabel}>
      {SIDES.map((side) => (
        <SatellitePanel
          key={side}
          side={side}
          view={view}
          image={side === "latest" ? view.latest : view.normal}
          failed={failures[side]}
          onError={() => onImageError(side)}
        />
      ))}
    </fieldset>
  );
}

type SatellitePanelProps = {
  side: SatelliteSide;
  view: SatelliteView;
  image: SatelliteImageView | null;
  failed: boolean;
  onError: () => void;
};

function SatellitePanel({ side, view, image, failed, onError }: SatellitePanelProps) {
  const missing = image === null || failed;
  return (
    <figure className={`satellite-side satellite-side-${side}`}>
      <div className="satellite-frame">
        {missing ? (
          <p className="satellite-error" data-testid={`satellite-error-${side}`}>
            {SATELLITE_ALL_ERROR_TEXT}
          </p>
        ) : (
          <>
            <SatellitePhoto image={image} onError={onError} />
            {view.pins.map((pin) => (
              <MapPin key={pin.name} marker={pin} />
            ))}
            <RiverName marker={view.riverLabel} />
          </>
        )}
      </div>
      {missing ? null : <SideCaption image={image} />}
    </figure>
  );
}

function SatellitePhoto({ image, onError }: { image: SatelliteImageView; onError: () => void }) {
  return (
    // The static export serves these sized images from public; next/image would add nothing.
    // biome-ignore lint/performance/noImgElement: static export, the images are already sized
    <img
      className="satellite-image"
      src={image.imagePath}
      alt={image.alt}
      width={SATELLITE_IMAGE_WIDTH}
      height={SATELLITE_IMAGE_HEIGHT}
      loading="lazy"
      decoding="async"
      onError={onError}
    />
  );
}

function SideCaption({ image }: { image: SatelliteImageView }) {
  return (
    <figcaption className="satellite-side-caption">
      <p className="satellite-side-label">{image.title}</p>
      <p className="satellite-side-date">{image.date}</p>
      <p className="satellite-side-height">{image.heightText}</p>
    </figcaption>
  );
}

function MapPin({ marker }: { marker: SatelliteMarker }) {
  return (
    <span className="satellite-marker satellite-pin" aria-hidden="true" ref={placeMarker(marker)}>
      <span className="satellite-pin-name">{marker.name}</span>
    </span>
  );
}

function RiverName({ marker }: { marker: SatelliteMarker }) {
  return (
    <span className="satellite-marker satellite-river" aria-hidden="true" ref={placeMarker(marker)}>
      <span className="satellite-river-name">{marker.name}</span>
    </span>
  );
}

/** Set through CSSOM, not through a style attribute, so the CSP keeps working. */
function placeMarker(marker: SatelliteMarker): (element: HTMLElement | null) => void {
  return (element) => {
    if (element === null) {
      return;
    }
    element.style.setProperty("left", `${marker.x}${PERCENT_UNIT}`);
    element.style.setProperty("top", `${marker.y}${PERCENT_UNIT}`);
    element.style.setProperty("visibility", "visible");
  };
}
